/*======> Reference By Comment <======
 * ===> 01 - Local API Activity
 */

use rusqlite::{Connection, Result};

use super::api::issue_parent_id;
use super::models::{AppState, HistoryEntry, Issue, Project};

const HISTORY_LIMIT: usize = 500;

//=====> Local API Activity <=====//

pub(super) fn task_status_label(state: &AppState, issue: &Issue) -> String {
    let custom_id = state
        .issue_extras
        .get(&issue.id)
        .and_then(|extras| extras.workflow_status_id.as_deref());
    if let Some(status) = state
        .workflow_statuses
        .iter()
        .find(|status| Some(status.id.as_str()) == custom_id)
    {
        return status.label.clone();
    }
    match issue.status.as_str() {
        "backlog" => "Backlog",
        "todo" => "Todo",
        "in_progress" => "In progress",
        "done" => "Done",
        _ => &issue.status,
    }
    .into()
}

fn project_name<'a>(state: &'a AppState, id: Option<&str>) -> &'a str {
    state
        .projects
        .iter()
        .find(|project| Some(project.id.as_str()) == id)
        .map_or("Inbox", |project| project.name.as_str())
}

pub(super) fn record_task(
    connection: &Connection,
    state: &mut AppState,
    task: &Issue,
    previous: Option<(&Issue, &str, Option<&str>)>,
) -> Result<()> {
    let mut project_ids = task.project_id.iter().cloned().collect::<Vec<_>>();
    let mut changes = Vec::new();
    if let Some((before, old_status, old_parent)) = previous {
        let new_status = task_status_label(state, task);
        if old_status != new_status {
            changes.push(format!("Status changed from {old_status} to {new_status}"));
        }
        if before.title != task.title {
            changes.push(format!("Title changed from \"{}\"", before.title));
        }
        if before.description != task.description {
            changes.push("Description updated".into());
        }
        if before.priority != task.priority {
            changes.push(format!("Priority changed to {}", task.priority));
        }
        if before.due_date != task.due_date {
            changes.push(task.due_date.as_ref().map_or_else(
                || "Due date cleared".into(),
                |date| format!("Due date set to {date}"),
            ));
        }
        if before.project_id != task.project_id {
            changes.push(format!(
                "Moved from {} to {}",
                project_name(state, before.project_id.as_deref()),
                project_name(state, task.project_id.as_deref()),
            ));
            project_ids.extend(before.project_id.iter().cloned());
        }
        if before.labels != task.labels {
            changes.push("Labels updated".into());
        }
        if old_parent != issue_parent_id(state, &task.id) {
            changes.push("Parent task changed".into());
        }
    } else {
        changes.push("Task created".into());
    }
    append(
        connection,
        state,
        project_ids,
        Some(task.id.clone()),
        format!("{} · {}", task.key, task.title),
        &task.updated_at,
        changes,
    )
}

pub(super) fn record_project_created(
    connection: &Connection,
    state: &mut AppState,
    project: &Project,
) -> Result<()> {
    append(
        connection,
        state,
        vec![project.id.clone()],
        None,
        project.name.clone(),
        &project.created_at,
        vec!["Project created".into()],
    )
}

fn append(
    connection: &Connection,
    state: &mut AppState,
    project_ids: Vec<String>,
    task_id: Option<String>,
    subject: String,
    at: &str,
    changes: Vec<String>,
) -> Result<()> {
    if changes.is_empty() {
        return Ok(());
    }
    let id = connection.query_row("SELECT lower(hex(randomblob(16)))", [], |row| row.get(0))?;
    state.history.insert(
        0,
        HistoryEntry {
            id,
            at: at.into(),
            project_ids,
            task_id,
            subject,
            changes,
            source: "local-api".into(),
        },
    );
    state.history.truncate(HISTORY_LIMIT);
    Ok(())
}
