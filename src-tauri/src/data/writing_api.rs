/*======> Reference By Comment <======
 * ===> 01 - Writing Records
 * ===> 02 - Workspace Reads
 * ===> 03 - Entry Mutations
 * ===> 04 - Link Validation
 */

use std::collections::HashSet;

use rusqlite::Connection;
use serde::{Deserialize, Deserializer};
use serde_json::{json, Value};

use super::agent_api::{new_identity, storage_error, workspace, ApiResult};
use super::api::now_stamp;
use super::db;
use super::models::{AppState, DocumentRecord, Note};

//=====> Writing Records <=====//

#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    Note,
    Document,
}

impl Kind {
    pub fn from_collection(collection: &str) -> Option<Self> {
        match collection {
            "notes" => Some(Self::Note),
            "documents" => Some(Self::Document),
            _ => None,
        }
    }

    fn prefix(self) -> &'static str {
        match self {
            Self::Note => "note",
            Self::Document => "doc",
        }
    }

    fn folder_kind(self) -> &'static str {
        match self {
            Self::Note => "notes",
            Self::Document => "documents",
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct EntryPatch {
    title: Option<String>,
    content: Option<String>,
    pinned: Option<bool>,
    tags: Option<Vec<String>>,
    #[serde(default, deserialize_with = "nullable")]
    project_id: Option<Option<String>>,
    #[serde(default, deserialize_with = "nullable")]
    task_id: Option<Option<String>>,
    #[serde(default, deserialize_with = "nullable")]
    folder_id: Option<Option<String>>,
    #[serde(default, deserialize_with = "nullable")]
    parent_id: Option<Option<String>>,
}

fn nullable<'de, D: Deserializer<'de>>(value: D) -> Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(value).map(Some)
}

//=====> Workspace Reads <=====//

pub fn read(
    connection: &Connection,
    kind: Kind,
    id: Option<&str>,
    project: Option<&str>,
) -> ApiResult<Value> {
    let state = workspace(connection)?;
    if let Some(id) = id {
        return entry(&state, kind, id);
    }
    let belongs = |project_id: Option<&str>| project.is_none() || project == project_id;
    let entries: Vec<Value> = match kind {
        Kind::Note => state
            .notes
            .iter()
            .filter(|note| belongs(note.project_id.as_deref()))
            .map(|note| note_value(&state, note))
            .collect(),
        Kind::Document => state
            .documents
            .iter()
            .filter(|doc| belongs(doc.project_id.as_deref()))
            .map(|doc| document_value(&state, doc))
            .collect(),
    };
    Ok(json!(entries))
}

fn entry(state: &AppState, kind: Kind, id: &str) -> ApiResult<Value> {
    match kind {
        Kind::Note => state
            .notes
            .iter()
            .find(|record| record.id == id)
            .map(|note| note_value(state, note)),
        Kind::Document => state
            .documents
            .iter()
            .find(|record| record.id == id)
            .map(|doc| document_value(state, doc)),
    }
    .ok_or_else(|| (404, "Writing entry not found".into()))
}

fn note_value(state: &AppState, note: &Note) -> Value {
    let mut value = json!(note);
    value["folderId"] = json!(state.note_folders.get(&note.id));
    value["taskId"] = json!(state.task_links.get(&format!("note:{}", note.id)));
    value
}

fn document_value(state: &AppState, document: &DocumentRecord) -> Value {
    let mut value = json!(document);
    value["taskId"] = json!(state.task_links.get(&format!("doc:{}", document.id)));
    value
}

//=====> Entry Mutations <=====//

pub fn save(
    connection: &mut Connection,
    kind: Kind,
    id: Option<&str>,
    patch: EntryPatch,
) -> ApiResult<Value> {
    let mut state = workspace(connection)?;
    let (id, stamp) = match id {
        Some(id) => {
            entry(&state, kind, id)?;
            (
                id.to_string(),
                now_stamp(connection).map_err(storage_error)?,
            )
        }
        None => new_identity(connection, kind.prefix())?,
    };
    validate(&state, kind, &id, &patch)?;
    match kind {
        Kind::Note => save_note(&mut state, &id, &stamp, &patch),
        Kind::Document => save_document(&mut state, &id, &stamp, &patch),
    }
    let link = format!("{}:{id}", kind.prefix());
    if let Some(task_id) = patch.task_id {
        if let Some(task_id) = task_id {
            state.task_links.insert(link, task_id);
        } else {
            state.task_links.remove(&link);
        }
    }
    db::save_state(connection, &state).map_err(storage_error)?;
    entry(&state, kind, &id)
}

fn save_note(state: &mut AppState, id: &str, stamp: &str, patch: &EntryPatch) {
    let mut note = state
        .notes
        .iter()
        .find(|note| note.id == id)
        .cloned()
        .unwrap_or_else(|| Note {
            id: id.into(),
            title: "Untitled note".into(),
            content: String::new(),
            project_id: None,
            tags: Vec::new(),
            pinned: false,
            created_at: stamp.into(),
            updated_at: stamp.into(),
        });
    if let Some(value) = &patch.title {
        note.title = value.clone();
    }
    if let Some(value) = &patch.content {
        note.content = value.clone();
    }
    if let Some(value) = &patch.project_id {
        note.project_id = value.clone();
    }
    if let Some(value) = &patch.tags {
        note.tags = value.clone();
    }
    if let Some(value) = patch.pinned {
        note.pinned = value;
    }
    note.updated_at = stamp.into();
    if let Some(current) = state.notes.iter_mut().find(|note| note.id == id) {
        *current = note;
    } else {
        state.notes.insert(0, note);
    }
    if let Some(folder) = &patch.folder_id {
        if let Some(folder) = folder {
            state.note_folders.insert(id.into(), folder.clone());
        } else {
            state.note_folders.remove(id);
        }
    }
}

fn save_document(state: &mut AppState, id: &str, stamp: &str, patch: &EntryPatch) {
    let mut doc = state
        .documents
        .iter()
        .find(|doc| doc.id == id)
        .cloned()
        .unwrap_or_else(|| DocumentRecord {
            id: id.into(),
            title: "Untitled document".into(),
            content: String::new(),
            project_id: None,
            pinned: false,
            folder_id: None,
            parent_id: None,
            created_at: stamp.into(),
            updated_at: stamp.into(),
        });
    if let Some(value) = &patch.title {
        doc.title = value.clone();
    }
    if let Some(value) = &patch.content {
        doc.content = value.clone();
    }
    if let Some(value) = &patch.project_id {
        doc.project_id = value.clone();
    }
    if let Some(value) = &patch.folder_id {
        doc.folder_id = value.clone();
    }
    if let Some(value) = &patch.parent_id {
        doc.parent_id = value.clone();
    }
    if let Some(value) = patch.pinned {
        doc.pinned = value;
    }
    doc.updated_at = stamp.into();
    if let Some(current) = state.documents.iter_mut().find(|doc| doc.id == id) {
        *current = doc;
    } else {
        state.documents.insert(0, doc);
    }
}

pub fn delete(connection: &mut Connection, kind: Kind, id: &str) -> ApiResult<Value> {
    let mut state = workspace(connection)?;
    let removed = entry(&state, kind, id)?;
    match kind {
        Kind::Note => {
            state.notes.retain(|note| note.id != id);
            state.note_folders.remove(id);
        }
        Kind::Document => {
            let parent = state
                .documents
                .iter()
                .find(|doc| doc.id == id)
                .and_then(|doc| doc.parent_id.clone());
            state.documents.retain(|doc| doc.id != id);
            for child in state
                .documents
                .iter_mut()
                .filter(|doc| doc.parent_id.as_deref() == Some(id))
            {
                child.parent_id.clone_from(&parent);
            }
        }
    }
    state.task_links.remove(&format!("{}:{id}", kind.prefix()));
    db::save_state(connection, &state).map_err(storage_error)?;
    Ok(json!({"deleted": true, "id": removed["id"]}))
}

//=====> Link Validation <=====//

fn validate(state: &AppState, kind: Kind, id: &str, patch: &EntryPatch) -> ApiResult<()> {
    if patch
        .title
        .as_ref()
        .is_some_and(|v| v.chars().count() > 200)
        || patch.content.as_ref().is_some_and(|v| v.len() > 1_000_000)
    {
        return Err((
            400,
            "Use up to 200 title characters and 1 MB of content".into(),
        ));
    }
    if patch.tags.is_some() && kind != Kind::Note
        || patch.parent_id.is_some() && kind != Kind::Document
    {
        return Err((
            400,
            "Tags belong to notes and parent pages belong to documents".into(),
        ));
    }
    if patch
        .project_id
        .as_ref()
        .and_then(Option::as_ref)
        .is_some_and(|id| !state.projects.iter().any(|p| p.id == *id))
    {
        return Err((400, "Project not found".into()));
    }
    if patch
        .task_id
        .as_ref()
        .and_then(Option::as_ref)
        .is_some_and(|id| !state.issues.iter().any(|issue| issue.id == *id))
    {
        return Err((400, "Task not found".into()));
    }
    if patch
        .folder_id
        .as_ref()
        .and_then(Option::as_ref)
        .is_some_and(|id| {
            !state
                .folders
                .iter()
                .any(|folder| folder.id == *id && folder.kind == kind.folder_kind())
        })
    {
        return Err((400, "Folder not found in this collection".into()));
    }
    let mut parent = patch.parent_id.as_ref().and_then(Option::as_deref);
    let mut visited = HashSet::from([id]);
    while let Some(candidate) = parent {
        if !visited.insert(candidate) {
            return Err((400, "Parent page would create a cycle".into()));
        }
        let document = state
            .documents
            .iter()
            .find(|doc| doc.id == candidate)
            .ok_or_else(|| (400, "Parent page not found".into()))?;
        parent = document.parent_id.as_deref();
    }
    Ok(())
}
