/*======> Reference By Comment <======
 * ===> 01 - Workspace Helpers
 * ===> 02 - Project Creation
 */

use rusqlite::Connection;
use serde::Deserialize;

use super::{
    api::now_stamp,
    db,
    models::{ActivityEntry, AppState, Project},
};

//=====> Workspace Helpers <=====//

pub type ApiResult<T> = Result<T, (u16, String)>;

pub fn storage_error(_: rusqlite::Error) -> (u16, String) {
    (500, "Workspace storage failed".into())
}

pub fn workspace(connection: &Connection) -> ApiResult<AppState> {
    db::load_state(connection)
        .map_err(storage_error)?
        .ok_or_else(|| (404, "Workspace is not initialized".into()))
}

pub fn new_identity(connection: &Connection, prefix: &str) -> ApiResult<(String, String)> {
    let random: String = connection
        .query_row("SELECT lower(hex(randomblob(16)))", [], |row| row.get(0))
        .map_err(storage_error)?;
    Ok((
        format!("{prefix}-api-{random}"),
        now_stamp(connection).map_err(storage_error)?,
    ))
}

//=====> Project Creation <=====//

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectDraft {
    name: String,
    key: Option<String>,
    #[serde(default)]
    description: String,
    color: Option<String>,
    status: Option<String>,
    target_date: Option<String>,
}

pub fn create_project(connection: &mut Connection, draft: ProjectDraft) -> ApiResult<Project> {
    let mut state = workspace(connection)?;
    let name = draft.name.trim();
    if name.is_empty() || name.chars().count() > 160 {
        return Err((400, "Project name must have 1 to 160 characters".into()));
    }
    let key = project_key(&state.projects, name, draft.key.as_deref())?;
    let color = draft.color.as_deref().unwrap_or("violet");
    if !matches!(
        color,
        "violet" | "blue" | "emerald" | "amber" | "rose" | "cyan"
    ) {
        return Err((400, "Unknown project color".into()));
    }
    let status = draft.status.as_deref().unwrap_or("active");
    if !matches!(status, "active" | "paused" | "done") {
        return Err((400, "Unknown project status".into()));
    }
    if let Some(date) = &draft.target_date {
        let valid: bool = connection
            .query_row(
                "SELECT coalesce(strftime('%Y-%m-%d', ?1, '+0 days') = ?1, 0)",
                [date],
                |row| row.get(0),
            )
            .map_err(storage_error)?;
        if date.len() != 10 || !valid {
            return Err((400, "Target date must be a valid YYYY-MM-DD date".into()));
        }
    }
    let (id, stamp) = new_identity(connection, "project")?;
    let project = Project {
        id,
        name: name.into(),
        key,
        description: draft.description,
        color: color.into(),
        status: status.into(),
        created_at: stamp.clone(),
        target_date: draft.target_date,
        currency: "USD".into(),
        estimated_cost: None,
        actual_cost: None,
    };
    state.projects.push(project.clone());
    super::history::record_project_created(connection, &mut state, &project).map_err(storage_error)?;
    state.activity.insert(
        0,
        ActivityEntry {
            id: format!("activity-{}", project.id),
            kind: "project".into(),
            message: format!("Created project · {}", project.name),
            at: stamp,
        },
    );
    state.activity.truncate(60);
    db::save_state(connection, &state).map_err(storage_error)?;
    Ok(project)
}

fn project_key(projects: &[Project], name: &str, requested: Option<&str>) -> ApiResult<String> {
    let exists = |key: &str| {
        projects
            .iter()
            .any(|project| project.key.eq_ignore_ascii_case(key))
    };
    if let Some(raw) = requested {
        let key = raw.trim().to_ascii_uppercase();
        if key.is_empty() || key.len() > 12 || !key.bytes().all(|byte| byte.is_ascii_alphanumeric())
        {
            return Err((
                400,
                "Project key must have 1 to 12 ASCII letters or digits".into(),
            ));
        }
        return if exists(&key) {
            Err((409, "Project key is already in use".into()))
        } else {
            Ok(key)
        };
    }

    let cleaned: String = name
        .to_uppercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == ' ')
        .collect();
    let words: Vec<&str> = cleaned.split_whitespace().collect();
    let base: String = match words.as_slice() {
        [] => "PROJ".into(),
        [word] => word.chars().take(4).collect(),
        _ => words
            .iter()
            .take(3)
            .filter_map(|word| word.chars().next())
            .collect(),
    };
    if !exists(&base) {
        return Ok(base);
    }
    for suffix in 2..=projects.len() + 1 {
        let candidate = format!("{base}{suffix}");
        if !exists(&candidate) {
            return Ok(candidate);
        }
    }
    Err((409, "Could not allocate a project key".into()))
}
