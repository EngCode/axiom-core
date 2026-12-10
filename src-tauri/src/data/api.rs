/*======> Reference By Comment <======
 * ===> 01 - Input Contracts
 * ===> 02 - Mutations
 */

//=====> Input Contracts <=====//

use std::collections::HashSet;

use rusqlite::Connection;
use serde::{Deserialize, Deserializer};

use super::models::{ActivityEntry, AppState, Issue};
use super::{db, history};

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct IssuePatch {
    pub title: Option<String>,
    pub description: Option<String>,
    pub status: Option<String>,
    #[serde(default, deserialize_with = "nullable_id")]
    pub workflow_status_id: Option<Option<String>>,
    pub priority: Option<String>,
    pub labels: Option<Vec<String>>,
    pub due_date: Option<String>,
    pub project_id: Option<String>,
    #[serde(default, deserialize_with = "nullable_id")]
    pub parent_id: Option<Option<String>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct IssueDraft {
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub priority: Option<String>,
    #[serde(default)]
    pub workflow_status_id: Option<String>,
    #[serde(default)]
    pub project_id: Option<String>,
    pub parent_id: Option<String>,
    #[serde(default)]
    pub labels: Vec<String>,
    #[serde(default)]
    pub due_date: Option<String>,
}

fn nullable_id<'de, D: Deserializer<'de>>(
    deserializer: D,
) -> Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(deserializer).map(Some)
}

fn resolve_status(
    state: &AppState,
    status: Option<&str>,
    workflow_id: Option<&str>,
) -> rusqlite::Result<Option<String>> {
    if let Some(value) = status {
        if !valid_status(value) {
            return Err(rusqlite::Error::InvalidParameterName(
                "invalid status".into(),
            ));
        }
    }
    let Some(workflow_id) = workflow_id else {
        return Ok(status.map(str::to_owned));
    };
    let workflow = state
        .workflow_statuses
        .iter()
        .find(|entry| entry.id == workflow_id && valid_status(&entry.role))
        .ok_or_else(|| rusqlite::Error::InvalidParameterName("unknown workflowStatusId".into()))?;
    if status.is_some_and(|value| value != workflow.role) {
        return Err(rusqlite::Error::InvalidParameterName(
            "status does not match workflowStatusId role".into(),
        ));
    }
    Ok(Some(workflow.role.clone()))
}

//=====> Mutations <=====//

pub(super) fn now_stamp(connection: &Connection) -> rusqlite::Result<String> {
    connection.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now')", [], |row| {
        row.get(0)
    })
}

fn valid_status(value: &str) -> bool {
    matches!(value, "backlog" | "todo" | "in_progress" | "done")
}

fn valid_priority(value: &str) -> bool {
    matches!(value, "urgent" | "high" | "medium" | "low" | "none")
}

//===> Resolve and Validate the Task Hierarchy <===//
pub(crate) fn find_issue<'a>(state: &'a AppState, id_or_key: &str) -> Option<&'a Issue> {
    state
        .issues
        .iter()
        .find(|issue| issue.id == id_or_key || issue.key == id_or_key)
}

pub(crate) fn issue_parent_id<'a>(state: &'a AppState, issue_id: &str) -> Option<&'a str> {
    state.issue_extras.get(issue_id)?.parent_id.as_deref()
}

fn resolve_parent(
    state: &AppState,
    issue: &Issue,
    parent: Option<&str>,
) -> rusqlite::Result<Option<String>> {
    let Some(parent) = parent.map(str::trim).filter(|parent| !parent.is_empty()) else {
        return Ok(None);
    };
    let invalid = |message: &str| rusqlite::Error::InvalidParameterName(message.into());
    let parent = find_issue(state, parent).ok_or_else(|| invalid("unknown parentId"))?;
    if parent.id == issue.id {
        return Err(invalid("a task cannot be its own parent"));
    }
    if parent.project_id != issue.project_id {
        return Err(invalid("parentId must be in the same project"));
    }

    let mut seen = HashSet::from([issue.id.as_str()]);
    let mut ancestor = Some(parent.id.as_str());
    while let Some(id) = ancestor {
        if !seen.insert(id) {
            return Err(invalid("parentId would create or join a task cycle"));
        }
        ancestor = issue_parent_id(state, id);
    }
    Ok(Some(parent.id.clone()))
}

/// Applies a partial issue update and returns the new issue. The write path is the same snapshot
/// `save_state` command the UI uses, so counters and activity stay coherent.
pub fn update_issue(
    connection: &mut Connection,
    issue_id: &str,
    patch: &IssuePatch,
) -> rusqlite::Result<Option<Issue>> {
    let Some(mut state) = db::load_state(connection)? else {
        return Ok(None);
    };

    let Some(index) = state
        .issues
        .iter()
        .position(|issue| issue.id == issue_id || issue.key == issue_id)
    else {
        return Ok(None);
    };

    let issue_id = state.issues[index].id.clone();
    let prior_issue = state.issues[index].clone();
    let prior_status = &prior_issue.status;
    let prior_label = history::task_status_label(&state, &prior_issue);
    let prior_parent = issue_parent_id(&state, &issue_id).map(str::to_owned);
    let status = resolve_status(
        &state,
        patch.status.as_deref(),
        patch
            .workflow_status_id
            .as_ref()
            .and_then(|id| id.as_deref()),
    )?;
    let stamp = now_stamp(connection)?;
    let (updated, status_message) = {
        let issue = &mut state.issues[index];

        if let Some(title) = &patch.title {
            if !title.trim().is_empty() {
                issue.title = title.trim().to_string();
            }
        }
        if let Some(description) = &patch.description {
            issue.description = description.clone();
        }
        if let Some(status) = &status {
            if issue.status != *status {
                issue.completed_at = (status == "done").then(|| stamp.clone());
                issue.status = status.clone();
            }
        }
        if let Some(priority) = &patch.priority {
            if !valid_priority(priority) {
                return Err(rusqlite::Error::InvalidParameterName(priority.clone()));
            }
            issue.priority = priority.clone();
        }
        if let Some(labels) = &patch.labels {
            issue.labels = labels.clone();
        }
        if let Some(due_date) = &patch.due_date {
            issue.due_date = if due_date.trim().is_empty() {
                None
            } else {
                Some(due_date.clone())
            };
        }
        if let Some(project_id) = &patch.project_id {
            issue.project_id = if project_id.trim().is_empty() {
                None
            } else {
                Some(project_id.clone())
            };
        }

        issue.updated_at = stamp.clone();
        let message = (prior_status != "done" && issue.status == "done")
            .then(|| format!("Completed {} · {}", issue.key, issue.title));

        (issue.clone(), message)
    };

    let project_changed = prior_issue.project_id != updated.project_id;
    if project_changed
        && state.issues.iter().any(|child| {
            issue_parent_id(&state, &child.id) == Some(issue_id.as_str())
                && child.project_id != updated.project_id
        })
    {
        return Err(rusqlite::Error::InvalidParameterName(
            "move or detach child tasks before changing their parent's project".into(),
        ));
    }
    if patch.parent_id.is_some() || project_changed {
        let requested_parent = patch.parent_id.as_ref().unwrap_or(&prior_parent);
        let parent = resolve_parent(&state, &updated, requested_parent.as_deref())?;
        if parent.is_some() || state.issue_extras.contains_key(&issue_id) {
            state
                .issue_extras
                .entry(issue_id.clone())
                .or_default()
                .parent_id = parent;
        }
    }

    if let Some(workflow_id) = &patch.workflow_status_id {
        if workflow_id.is_some() || state.issue_extras.contains_key(&issue_id) {
            state
                .issue_extras
                .entry(issue_id)
                .or_default()
                .workflow_status_id = workflow_id.clone();
        }
    } else if let Some(status) = &status {
        if status != prior_status {
            if let Some(extras) = state.issue_extras.get_mut(&issue_id) {
                extras.workflow_status_id = None;
            }
        }
    }

    if let Some(message) = status_message {
        state.activity.insert(
            0,
            ActivityEntry {
                id: format!("a-api-{stamp}"),
                kind: "issue".to_string(),
                message,
                at: stamp,
            },
        );
    }

    history::record_task(
        connection,
        &mut state,
        &updated,
        Some((&prior_issue, &prior_label, prior_parent.as_deref())),
    )?;
    db::save_state(connection, &state)?;
    Ok(Some(updated))
}

/// Creates an issue through the same counter/key rules as the UI.
pub fn create_issue(connection: &mut Connection, draft: &IssueDraft) -> rusqlite::Result<Issue> {
    let Some(mut state) = db::load_state(connection)? else {
        return Err(rusqlite::Error::QueryReturnedNoRows);
    };

    let title = draft.title.trim();
    if title.is_empty() {
        return Err(rusqlite::Error::InvalidParameterName("title".to_string()));
    }

    let status = resolve_status(
        &state,
        draft.status.as_deref(),
        draft.workflow_status_id.as_deref(),
    )?
    .unwrap_or_else(|| "todo".into());
    let priority = draft.priority.clone().unwrap_or_else(|| "none".to_string());
    if !valid_priority(&priority) {
        return Err(rusqlite::Error::InvalidParameterName(priority));
    }

    let stamp = now_stamp(connection)?;
    let next = state.counters.issue + 1;
    let prefix = draft
        .project_id
        .as_ref()
        .and_then(|id| state.projects.iter().find(|project| &project.id == id))
        .map(|project| project.key.clone())
        .unwrap_or_else(|| "TASK".to_string());

    let issue = Issue {
        id: format!("i-api-{next}"),
        key: format!("{prefix}-{next}"),
        title: title.to_string(),
        description: draft.description.clone(),
        status: status.clone(),
        priority,
        project_id: draft.project_id.clone(),
        labels: draft.labels.clone(),
        due_date: draft.due_date.clone(),
        created_at: stamp.clone(),
        updated_at: stamp.clone(),
        completed_at: if status == "done" {
            Some(stamp.clone())
        } else {
            None
        },
    };

    let parent = resolve_parent(&state, &issue, draft.parent_id.as_deref())?;
    if parent.is_some() || draft.workflow_status_id.is_some() {
        let extras = state.issue_extras.entry(issue.id.clone()).or_default();
        extras.parent_id = parent;
        extras.workflow_status_id = draft.workflow_status_id.clone();
    }
    state.counters.issue = next;
    state.issues.insert(0, issue.clone());
    state.activity.insert(
        0,
        ActivityEntry {
            id: format!("a-api-{next}"),
            kind: "issue".to_string(),
            message: format!("Created {} · {}", issue.key, issue.title),
            at: stamp,
        },
    );

    history::record_task(connection, &mut state, &issue, None)?;
    db::save_state(connection, &state)?;
    Ok(issue)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::data::models::{Note, TimeEntry, WorkflowStatus};
    use serde_json::json;
    use std::path::Path;

    fn initialized_workspace() -> Connection {
        let connection = db::open(Path::new(":memory:")).unwrap();
        connection
            .execute(
                "INSERT INTO meta (key, value) VALUES ('initialized', '1')",
                [],
            )
            .unwrap();
        connection
    }

    fn create_task(connection: &mut Connection, value: serde_json::Value) -> Issue {
        create_issue(connection, &serde_json::from_value(value).unwrap()).unwrap()
    }

    #[test]
    fn custom_statuses_preserve_roles_and_completion_across_mutations() {
        let mut connection = initialized_workspace();
        let mut state = db::load_state(&connection).unwrap().unwrap();
        state.workflow_statuses = vec![
            WorkflowStatus {
                id: "qa".into(),
                label: "Testing QA".into(),
                role: "in_progress".into(),
            },
            WorkflowStatus {
                id: "shipped".into(),
                label: "Shipped".into(),
                role: "done".into(),
            },
        ];
        db::save_state(&mut connection, &state).unwrap();

        let draft =
            serde_json::from_value(json!({"title": "Review", "workflowStatusId": "qa"})).unwrap();
        let issue = create_issue(&mut connection, &draft).unwrap();
        assert_eq!(issue.status, "in_progress");
        let patch = |value| serde_json::from_value::<IssuePatch>(value).unwrap();
        let invalid = patch(json!({"status": "done", "workflowStatusId": "qa"}));
        assert!(update_issue(&mut connection, &issue.id, &invalid).is_err());
        let unknown = patch(json!({"workflowStatusId": "missing"}));
        assert!(update_issue(&mut connection, &issue.id, &unknown).is_err());
        let unchanged = patch(json!({"status": "in_progress"}));
        update_issue(&mut connection, &issue.id, &unchanged).unwrap();
        let state = db::load_state(&connection).unwrap().unwrap();
        assert_eq!(
            state.issue_extras[&issue.id].workflow_status_id.as_deref(),
            Some("qa")
        );

        let done = patch(json!({"workflowStatusId": "shipped"}));
        let updated = update_issue(&mut connection, &issue.key, &done)
            .unwrap()
            .unwrap();
        assert_eq!(updated.status, "done");
        assert!(updated.completed_at.is_some());
        let clear = patch(json!({"workflowStatusId": null}));
        let cleared = update_issue(&mut connection, &issue.key, &clear)
            .unwrap()
            .unwrap();
        assert_eq!(cleared.completed_at, updated.completed_at);
        let state = db::load_state(&connection).unwrap().unwrap();
        assert_eq!(state.issue_extras[&issue.id].workflow_status_id, None);
        assert_eq!(state.history.len(), 3);
        assert_eq!(state.history[0].task_id.as_deref(), Some(issue.id.as_str()));
        assert_eq!(
            state.history[0].changes,
            ["Status changed from Shipped to Done"]
        );
        assert_eq!(
            state.history[1].changes,
            ["Status changed from Testing QA to Shipped"]
        );
        assert_eq!(state.history[2].changes, ["Task created"]);
    }

    #[test]
    fn reparenting_preserves_task_identity_and_linked_data() {
        let mut connection = initialized_workspace();
        let root = create_task(&mut connection, json!({"title": "Root"}));
        let parent = create_task(
            &mut connection,
            json!({"title": "Parent", "parentId": root.key}),
        );
        let child = create_task(
            &mut connection,
            json!({"title": "Child", "parentId": root.id}),
        );
        let mut state = db::load_state(&connection).unwrap().unwrap();
        assert_eq!(issue_parent_id(&state, &parent.id), Some(root.id.as_str()));
        assert_eq!(issue_parent_id(&state, &child.id), Some(root.id.as_str()));
        state.task_links.insert("qa-note".into(), child.id.clone());
        state.notes.push(Note {
            id: "qa-note".into(),
            title: "QA instructions".into(),
            content: "Verify the child".into(),
            project_id: None,
            tags: vec!["qa".into()],
            pinned: false,
            created_at: child.created_at.clone(),
            updated_at: child.updated_at.clone(),
        });
        state.time_entries.push(TimeEntry {
            id: "time-entry".into(),
            project_id: None,
            task_id: Some(child.id.clone()),
            description: String::new(),
            started_at: child.created_at.clone(),
            ended_at: None,
            created_at: child.created_at.clone(),
        });
        state.issue_extras.get_mut(&child.id).unwrap().blocked_by = vec![root.id.clone()];
        let previous_history = state.history[0].id.clone();
        db::save_state(&mut connection, &state).unwrap();

        let patch = |value| serde_json::from_value::<IssuePatch>(value).unwrap();
        let updated = update_issue(
            &mut connection,
            &child.key,
            &patch(json!({"parentId": parent.key})),
        )
        .unwrap()
        .unwrap();
        assert_eq!(updated.id, child.id);
        assert_eq!(updated.key, child.key);
        assert_eq!(updated.created_at, child.created_at);
        let state = db::load_state(&connection).unwrap().unwrap();
        assert_eq!(issue_parent_id(&state, &child.id), Some(parent.id.as_str()));
        assert_eq!(state.task_links["qa-note"], child.id);
        assert_eq!(state.notes[0].content, "Verify the child");
        assert_eq!(state.time_entries[0].task_id.as_ref(), Some(&child.id));
        assert_eq!(state.issue_extras[&child.id].blocked_by, [root.id]);
        assert_eq!(state.history[0].changes, ["Parent task changed"]);
        assert_eq!(state.history[1].id, previous_history);

        update_issue(
            &mut connection,
            &child.id,
            &patch(json!({"priority": "high"})),
        )
        .unwrap();
        let state = db::load_state(&connection).unwrap().unwrap();
        assert_eq!(issue_parent_id(&state, &child.id), Some(parent.id.as_str()));
        for value in [json!(null), json!("")] {
            update_issue(
                &mut connection,
                &child.id,
                &patch(json!({"parentId": parent.id})),
            )
            .unwrap();
            update_issue(
                &mut connection,
                &child.id,
                &patch(json!({"parentId": value})),
            )
            .unwrap();
            let state = db::load_state(&connection).unwrap().unwrap();
            assert_eq!(issue_parent_id(&state, &child.id), None);
        }
    }

    #[test]
    fn invalid_parents_and_unknown_fields_are_rejected() {
        let mut connection = initialized_workspace();
        let parent = create_task(&mut connection, json!({"title": "Parent"}));
        let child = create_task(
            &mut connection,
            json!({"title": "Child", "parentId": parent.id}),
        );
        let leaf = create_task(
            &mut connection,
            json!({"title": "Leaf", "parentId": child.id}),
        );
        for value in [
            json!({"parentId": "missing"}),
            json!({"parentId": parent.key}),
            json!({"parentId": leaf.id}),
            json!({"projectId": "other-project"}),
        ] {
            let patch = serde_json::from_value(value).unwrap();
            assert!(update_issue(&mut connection, &parent.id, &patch).is_err());
        }
        let cross_project =
            serde_json::from_value(json!({"projectId": "other-project", "parentId": parent.id}))
                .unwrap();
        assert!(update_issue(&mut connection, &child.id, &cross_project).is_err());
        let invalid_draft =
            serde_json::from_value(json!({"title": "Invalid", "parentId": "missing"})).unwrap();
        assert!(create_issue(&mut connection, &invalid_draft).is_err());
        let state = db::load_state(&connection).unwrap().unwrap();
        assert_eq!(state.counters.issue, 3);
        assert_eq!(state.history.len(), 3);
        assert_eq!(issue_parent_id(&state, &parent.id), None);
        assert_eq!(issue_parent_id(&state, &child.id), Some(parent.id.as_str()));
        assert!(serde_json::from_value::<IssuePatch>(json!({"parentID": parent.id})).is_err());
        assert!(serde_json::from_value::<IssueDraft>(
            json!({"title": "New", "parentID": parent.id})
        )
        .is_err());
    }
}
