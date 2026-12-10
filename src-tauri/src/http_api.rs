/*======> Reference By Comment <======
 * ===> 01 - Config
 * ===> 02 - Server
 * ===> 03 - Routes
 */

//=====> Config <=====//

use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU16, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

use crate::data::models::LibraryQuery;
use crate::data::{agent_api, api, db, writing_api};
use crate::library_db;
use crate::Db;

mod tool_api;

pub const DEFAULT_PORT: u16 = 47615;

static RUNNING: AtomicBool = AtomicBool::new(false);
static STARTED_PORT: AtomicU16 = AtomicU16::new(0);
static LAST_ERROR: Mutex<Option<String>> = Mutex::new(None);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiConfig {
    pub enabled: bool,
    pub port: u16,
    pub token: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiStatus {
    pub enabled: bool,
    pub port: u16,
    pub token: String,
    pub running: bool,
    pub error: Option<String>,
    pub restart_required: bool,
}

fn meta(connection: &Connection, key: &str) -> Option<String> {
    connection
        .query_row("SELECT value FROM meta WHERE key = ?1", [key], |row| {
            row.get(0)
        })
        .optional()
        .ok()
        .flatten()
}

fn set_meta(connection: &Connection, key: &str, value: &str) {
    let _ = connection.execute(
        "INSERT INTO meta(key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, value],
    );
}

fn new_token() -> String {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    format!("ax_{stamp:x}_{:x}", std::process::id())
}

pub fn ensure_config(connection: &Connection) -> ApiConfig {
    let enabled = meta(connection, "api.enabled")
        .map(|value| value != "0")
        .unwrap_or(true);
    let port = meta(connection, "api.port")
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(DEFAULT_PORT);
    let token = meta(connection, "api.token")
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            let token = new_token();
            set_meta(connection, "api.token", &token);
            token
        });
    set_meta(connection, "api.enabled", if enabled { "1" } else { "0" });
    set_meta(connection, "api.port", &port.to_string());
    ApiConfig {
        enabled,
        port,
        token,
    }
}

pub fn status(connection: &Connection) -> ApiStatus {
    let config = ensure_config(connection);
    let error = LAST_ERROR.lock().ok().and_then(|value| value.clone());
    ApiStatus {
        enabled: config.enabled,
        port: config.port,
        token: config.token,
        running: RUNNING.load(Ordering::SeqCst),
        error,
        restart_required: STARTED_PORT.load(Ordering::SeqCst) != 0
            && STARTED_PORT.load(Ordering::SeqCst) != config.port,
    }
}

pub fn save_config(connection: &Connection, config: &ApiConfig) -> Result<ApiStatus, String> {
    //===> Guard Clause: Port Range <===//
    if config.port < 1024 {
        return Err("Choose a port above 1023.".to_string());
    }
    if config.token.trim().len() < 8 {
        return Err("The API token must be at least 8 characters.".to_string());
    }
    set_meta(
        connection,
        "api.enabled",
        if config.enabled { "1" } else { "0" },
    );
    set_meta(connection, "api.port", &config.port.to_string());
    set_meta(connection, "api.token", config.token.trim());
    Ok(status(connection))
}

//=====> Server <=====//

pub fn start(app: AppHandle, config: ApiConfig) {
    if !config.enabled {
        return;
    }
    thread::spawn(move || serve(app, config));
}

fn serve(app: AppHandle, config: ApiConfig) {
    let listener = match TcpListener::bind(("127.0.0.1", config.port)) {
        Ok(listener) => listener,
        Err(error) => {
            if let Ok(mut slot) = LAST_ERROR.lock() {
                *slot = Some(format!(
                    "Could not bind 127.0.0.1:{} — {error}. Change the port in User → Local API.",
                    config.port
                ));
            }
            RUNNING.store(false, Ordering::SeqCst);
            return;
        }
    };

    RUNNING.store(true, Ordering::SeqCst);
    STARTED_PORT.store(config.port, Ordering::SeqCst);
    if let Ok(mut slot) = LAST_ERROR.lock() {
        *slot = None;
    }

    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        let app = app.clone();
        let token = config.token.clone();
        thread::spawn(move || {
            let _ = handle(stream, &app, &token);
        });
    }
}

fn handle(mut stream: TcpStream, app: &AppHandle, token: &str) -> std::io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(10)))?;
    stream.set_write_timeout(Some(Duration::from_secs(10)))?;
    let Some(request) = read_request(&mut stream) else {
        return write_response(&mut stream, 400, json!({ "error": "bad request" }));
    };

    //===> CORS Preflight <===//
    if request.method == "OPTIONS" {
        return write_response(&mut stream, 204, json!({}));
    }

    //===> Health Is Open; Everything Else Requires The Token <===//
    if request.path != "/v1/health" {
        let authorized = request
            .headers
            .get("authorization")
            .map(|value| value == &format!("Bearer {token}"))
            .unwrap_or(false)
            || request
                .headers
                .get("x-axiom-token")
                .map(|value| value == token)
                .unwrap_or(false);
        if !authorized {
            return write_response(&mut stream, 401, json!({ "error": "invalid token" }));
        }
    }

    match route(app, &request) {
        Ok((status, body)) => write_response(&mut stream, status, body),
        Err((status, message)) => write_response(&mut stream, status, json!({ "error": message })),
    }
}

struct Request {
    method: String,
    path: String,
    query: HashMap<String, String>,
    headers: HashMap<String, String>,
    body: String,
}

fn read_request(stream: &mut TcpStream) -> Option<Request> {
    let mut buffer = Vec::new();
    let mut chunk = [0u8; 4096];
    let header_end = loop {
        let read = stream.read(&mut chunk).ok()?;
        if read == 0 {
            return None;
        }
        buffer.extend_from_slice(&chunk[..read]);
        if buffer.windows(4).any(|window| window == b"\r\n\r\n") {
            break buffer.windows(4).position(|window| window == b"\r\n\r\n")? + 4;
        }
        if buffer.len() > 64 * 1024 {
            return None;
        }
    };

    let head = String::from_utf8_lossy(&buffer[..header_end]).into_owned();
    let mut lines = head.split("\r\n");
    let request_line = lines.next()?;
    let mut parts = request_line.split_whitespace();
    let method = parts.next()?.to_string();
    let target = parts.next()?.to_string();

    let mut headers = HashMap::new();
    for line in lines {
        let Some((name, value)) = line.split_once(':') else {
            continue;
        };
        headers.insert(name.trim().to_lowercase(), value.trim().to_string());
    }

    let length = headers
        .get("content-length")
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(0);
    if length > 12 * 1024 * 1024 {
        return None;
    }
    let mut body_bytes = buffer[header_end..].to_vec();
    while body_bytes.len() < length {
        let read = stream.read(&mut chunk).ok()?;
        if read == 0 {
            return None;
        }
        body_bytes.extend_from_slice(&chunk[..read]);
    }
    body_bytes.truncate(length);

    let (path, query_string) = target.split_once('?').unwrap_or((&target, ""));
    let mut query = HashMap::new();
    for pair in query_string.split('&').filter(|pair| !pair.is_empty()) {
        let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
        query.insert(key.to_string(), value.to_string());
    }

    Some(Request {
        method,
        path: path.to_string(),
        query,
        headers,
        body: String::from_utf8_lossy(&body_bytes).into_owned(),
    })
}

fn write_response(stream: &mut TcpStream, status: u16, body: Value) -> std::io::Result<()> {
    let text = serde_json::to_string(&body)
        .unwrap_or_else(|_| "{\"error\":\"serialization\"}".to_string());
    let reason = match status {
        200 => "OK",
        201 => "Created",
        204 => "No Content",
        400 => "Bad Request",
        401 => "Unauthorized",
        404 => "Not Found",
        409 => "Conflict",
        413 => "Payload Too Large",
        503 => "Service Unavailable",
        _ => "Error",
    };
    let response = format!(
        "HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: Authorization, Content-Type, X-Axiom-Token\r\nAccess-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS\r\nConnection: close\r\n\r\n{text}",
        text.len()
    );
    stream.write_all(response.as_bytes())?;
    stream.flush()
}

//=====> Routes <=====//

fn route(app: &AppHandle, request: &Request) -> Result<(u16, Value), (u16, String)> {
    let segments: Vec<&str> = request.path.trim_matches('/').split('/').collect();
    match (request.method.as_str(), segments.as_slice()) {
        ("GET", ["v1", "tools"]) => return Ok((200, tool_api::catalog())),
        ("POST", ["v1", "tools", id]) => return Ok((200, tool_api::run(id, &request.body)?)),
        _ => {}
    }
    let db = app.state::<Db>();
    let mut connection =
        db.0.lock()
            .map_err(|_| (500, "database lock".to_string()))?;

    if let ["v1", collection, tail @ ..] = segments.as_slice() {
        if let Some(kind) = writing_api::Kind::from_collection(collection) {
            return writing_route(app, &mut connection, request, kind, tail);
        }
    }

    match (&request.method[..], segments.as_slice()) {
        //===> Health & Version <===//
        ("GET", ["v1", "health"]) => Ok((
            200,
            json!({ "ok": true, "name": "Axiom Core", "version": env!("CARGO_PKG_VERSION") }),
        )),
        ("GET", ["v1", "version"]) => Ok((
            200,
            json!({ "name": "Axiom Core", "version": env!("CARGO_PKG_VERSION"), "api": 1 }),
        )),

        //===> Snapshot <===//
        ("GET", ["v1", "snapshot"]) => {
            let state = db::load_state(&connection)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "workspace is not initialized".to_string()))?;
            Ok((
                200,
                serde_json::to_value(state).map_err(|error| (500, error.to_string()))?,
            ))
        }

        //===> Projects <===//
        ("GET", ["v1", "projects"]) => {
            let state = db::load_state(&connection)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "workspace is not initialized".to_string()))?;
            Ok((200, json!(state.projects)))
        }
        ("POST", ["v1", "projects"]) => {
            let draft = serde_json::from_str(&request.body)
                .map_err(|error| (400, format!("invalid project: {error}")))?;
            let project = agent_api::create_project(&mut connection, draft)?;
            let _ = app.emit("axiom://state-changed", ());
            Ok((201, json!(project)))
        }
        ("GET", ["v1", "projects", id]) => {
            let state = db::load_state(&connection)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "workspace is not initialized".to_string()))?;
            let project = state
                .projects
                .iter()
                .find(|project| project.id == *id)
                .ok_or((404, "project not found".to_string()))?;
            let issues: Vec<_> = state
                .issues
                .iter()
                .filter(|issue| issue.project_id.as_deref() == Some(*id))
                .map(|issue| issue_response(issue, &state))
                .collect();
            Ok((200, json!({ "project": project, "issues": issues })))
        }

        //===> Issues <===//
        ("GET", ["v1", "workflow-statuses"]) => {
            let state = db::load_state(&connection)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "workspace is not initialized".to_string()))?;
            Ok((200, json!(state.workflow_statuses)))
        }
        ("GET", ["v1", "issues"]) => {
            let state = db::load_state(&connection)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "workspace is not initialized".to_string()))?;
            let parent = request
                .query
                .get("parent")
                .map(|parent| {
                    api::find_issue(&state, parent)
                        .ok_or((400, "unknown parent filter".to_string()))
                })
                .transpose()?;
            let issues: Vec<_> = state
                .issues
                .iter()
                .filter(|issue| {
                    request
                        .query
                        .get("project")
                        .map(|project| issue.project_id.as_deref() == Some(project.as_str()))
                        .unwrap_or(true)
                })
                .filter(|issue| {
                    request
                        .query
                        .get("status")
                        .map(|status| &issue.status == status)
                        .unwrap_or(true)
                })
                .filter(|issue| {
                    request.query.get("workflowStatusId").is_none_or(|id| {
                        state
                            .issue_extras
                            .get(&issue.id)
                            .and_then(|extras| extras.workflow_status_id.as_ref())
                            == Some(id)
                    })
                })
                .filter(|issue| {
                    parent.is_none_or(|parent| {
                        api::issue_parent_id(&state, &issue.id) == Some(parent.id.as_str())
                    })
                })
                .map(|issue| issue_response(issue, &state))
                .collect();
            Ok((200, json!(issues)))
        }
        ("GET", ["v1", "issues", id]) => {
            let state = db::load_state(&connection)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "workspace is not initialized".to_string()))?;
            let issue = api::find_issue(&state, id).ok_or((404, "issue not found".to_string()))?;
            Ok((200, issue_response(issue, &state)))
        }
        ("PATCH", ["v1", "issues", id]) => {
            let patch: api::IssuePatch = serde_json::from_str(&request.body)
                .map_err(|error| (400, format!("invalid patch: {error}")))?;
            let issue = api::update_issue(&mut connection, id, &patch)
                .map_err(|error| (400, error.to_string()))?
                .ok_or((404, "issue not found".to_string()))?;
            let _ = app.emit("axiom://state-changed", ());
            Ok((200, saved_issue_response(&connection, &issue)?))
        }
        ("POST", ["v1", "issues"]) => {
            let draft: api::IssueDraft = serde_json::from_str(&request.body)
                .map_err(|error| (400, format!("invalid draft: {error}")))?;
            let issue = api::create_issue(&mut connection, &draft)
                .map_err(|error| (400, error.to_string()))?;
            let _ = app.emit("axiom://state-changed", ());
            Ok((201, saved_issue_response(&connection, &issue)?))
        }

        //===> Library (read-only) <===//
        ("GET", ["v1", "library", "overview"]) => {
            let overview =
                library_db::overview(&connection).map_err(|error| (500, error.to_string()))?;
            Ok((
                200,
                serde_json::to_value(overview).map_err(|error| (500, error.to_string()))?,
            ))
        }
        ("GET", ["v1", "library", "categories"]) => {
            let categories =
                library_db::categories(&connection).map_err(|error| (500, error.to_string()))?;
            Ok((
                200,
                serde_json::to_value(categories).map_err(|error| (500, error.to_string()))?,
            ))
        }
        ("GET", ["v1", "library", "roots"]) => {
            let roots = library_db::roots(&connection).map_err(|error| (500, error.to_string()))?;
            Ok((
                200,
                serde_json::to_value(roots).map_err(|error| (500, error.to_string()))?,
            ))
        }
        ("GET", ["v1", "library", "runs"]) => {
            let runs =
                library_db::recent_runs(&connection).map_err(|error| (500, error.to_string()))?;
            Ok((
                200,
                serde_json::to_value(runs).map_err(|error| (500, error.to_string()))?,
            ))
        }
        ("GET", ["v1", "library", "items"]) => {
            let page_size = request
                .query
                .get("pageSize")
                .or_else(|| request.query.get("page_size"))
                .and_then(|value| value.parse::<i64>().ok());
            let query = LibraryQuery {
                genre: request.query.get("genre").cloned(),
                kind: request.query.get("kind").cloned(),
                category: request.query.get("category").cloned(),
                volume: request.query.get("volume").cloned(),
                status: request.query.get("status").cloned(),
                search: request.query.get("search").cloned(),
                sort: request.query.get("sort").cloned(),
                page: request
                    .query
                    .get("page")
                    .and_then(|value| value.parse::<i64>().ok()),
                page_size,
            };
            let page =
                library_db::query(&connection, &query).map_err(|error| (500, error.to_string()))?;
            Ok((
                200,
                serde_json::to_value(page).map_err(|error| (500, error.to_string()))?,
            ))
        }
        ("GET", ["v1", "library", "items", id]) => {
            let detail = library_db::item_detail(&connection, id)
                .map_err(|error| (500, error.to_string()))?
                .ok_or((404, "library item not found".to_string()))?;
            Ok((
                200,
                serde_json::to_value(detail).map_err(|error| (500, error.to_string()))?,
            ))
        }

        //===> Machine Description <===//
        ("GET", ["v1", "openapi.json"]) => Ok((200, openapi())),
        ("GET", ["v1"]) | ("GET", []) => Ok((200, openapi())),
        _ => Err((
            404,
            format!("no route for {} {}", request.method, request.path),
        )),
    }
}

fn writing_route(
    app: &AppHandle,
    connection: &mut Connection,
    request: &Request,
    kind: writing_api::Kind,
    tail: &[&str],
) -> agent_api::ApiResult<(u16, Value)> {
    let id = match tail {
        [] => None,
        [id] => Some(*id),
        _ => return Err((404, "Writing route not found".into())),
    };
    let result = match (request.method.as_str(), id) {
        ("GET", _) => {
            let project = request.query.get("project").map(String::as_str);
            return Ok((200, writing_api::read(connection, kind, id, project)?));
        }
        ("POST", None) | ("PATCH", Some(_)) => {
            let patch = serde_json::from_str(&request.body)
                .map_err(|error| (400, format!("invalid writing entry: {error}")))?;
            let status = if id.is_some() { 200 } else { 201 };
            (status, writing_api::save(connection, kind, id, patch)?)
        }
        ("DELETE", Some(id)) => (200, writing_api::delete(connection, kind, id)?),
        _ => return Err((404, "Writing route not found".into())),
    };
    let _ = app.emit("axiom://state-changed", ());
    Ok(result)
}

fn issue_response(
    issue: &crate::data::models::Issue,
    state: &crate::data::models::AppState,
) -> Value {
    let mut response = json!(issue);
    response["workflowStatusId"] = json!(state
        .issue_extras
        .get(&issue.id)
        .and_then(|extras| extras.workflow_status_id.as_deref()));
    response["parentId"] = json!(api::issue_parent_id(state, &issue.id));
    response
}

fn saved_issue_response(
    connection: &rusqlite::Connection,
    issue: &crate::data::models::Issue,
) -> Result<Value, (u16, String)> {
    let state = db::load_state(connection)
        .map_err(|error| (500, error.to_string()))?
        .ok_or((404, "workspace is not initialized".into()))?;
    Ok(issue_response(issue, &state))
}

fn openapi() -> Value {
    let parent_request = json!({
        "type": "string", "nullable": true,
        "description": "Parent task ID or key in the same project. Send null or an empty string to detach."
    });
    let issue_schema = json!({ "$ref": "#/components/schemas/Issue" });
    let issue_list = json!({ "type": "array", "items": issue_schema });
    let success = |schema: &Value| {
        json!({
            "description": "Success", "content": { "application/json": { "schema": schema } }
        })
    };
    let request_body = |schema: &str| {
        json!({
            "required": true, "content": { "application/json": { "schema": { "$ref": schema } } }
        })
    };
    let invalid_issue = json!({ "description": "Invalid input or unknown field" });
    let issue_not_found = json!({ "description": "Task not found" });
    let issue_fields = json!({
        "title": { "type": "string" },
        "description": { "type": "string" },
        "status": { "type": "string", "enum": ["backlog", "todo", "in_progress", "done"] },
        "priority": { "type": "string", "enum": ["urgent", "high", "medium", "low", "none"] },
        "projectId": { "type": "string", "nullable": true },
        "workflowStatusId": { "type": "string", "nullable": true },
        "labels": { "type": "array", "items": { "type": "string" } },
        "dueDate": { "type": "string", "nullable": true }
    });
    let mut patch_fields = issue_fields.clone();
    patch_fields["parentId"] = parent_request.clone();
    let mut draft_fields = patch_fields.clone();
    draft_fields["parentId"]["description"] = json!("Parent task ID or key in the same project.");
    let mut saved_fields = issue_fields;
    saved_fields["parentId"] = json!({
        "type": "string", "nullable": true, "description": "Stored parent task ID, or null for a top-level task."
    });
    for field in ["id", "key", "createdAt", "updatedAt"] {
        saved_fields[field] = json!({ "type": "string" });
    }
    saved_fields["completedAt"] = json!({ "type": "string", "nullable": true });
    let saved_fields_required: Vec<_> = saved_fields.as_object().unwrap().keys().collect();
    let project_response = json!({
        "type": "object", "required": ["project", "issues"],
        "properties": { "project": { "type": "object" }, "issues": issue_list }
    });

    json!({
        "openapi": "3.0.0",
        "info": { "title": "Axiom Core local API", "version": "1" },
        "servers": [{ "url": format!("http://127.0.0.1:{}", STARTED_PORT.load(Ordering::SeqCst)) }],
        "paths": {
            "/v1/health": { "get": { "summary": "Unauthenticated health check" } },
            "/v1/snapshot": { "get": { "summary": "Full workspace snapshot" } },
            "/v1/projects": {
                "get": { "summary": "List projects" },
                "post": { "summary": "Create a project" }
            },
            "/v1/projects/{id}": {
                "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }],
                "get": { "summary": "Project with its issues", "responses": { "200": success(&project_response) } }
            },
            "/v1/notes": {
                "get": { "summary": "List notes, optionally filter by project ID" },
                "post": { "summary": "Create a note" }
            },
            "/v1/notes/{id}": {
                "get": { "summary": "Read a note" }, "patch": { "summary": "Update a note" },
                "delete": { "summary": "Delete a note" }
            },
            "/v1/documents": {
                "get": { "summary": "List documents, optionally filter by project ID" },
                "post": { "summary": "Create a document" }
            },
            "/v1/documents/{id}": {
                "get": { "summary": "Read a document" }, "patch": { "summary": "Update a document" },
                "delete": { "summary": "Delete a document" }
            },
            "/v1/tools": { "get": { "summary": "List the available mini tools and image limits" } },
            "/v1/tools/{id}": { "post": { "summary": "Run resize, convert, tint, palette or contrast" } },
            "/v1/workflow-statuses": { "get": { "summary": "List custom issue workflow statuses" } },
            "/v1/issues": {
                "get": {
                    "summary": "List issues",
                    "parameters": [
                        { "name": "project", "in": "query", "schema": { "type": "string" } },
                        { "name": "status", "in": "query", "schema": { "type": "string" } },
                        { "name": "workflowStatusId", "in": "query", "schema": { "type": "string" } },
                        { "name": "parent", "in": "query", "schema": { "type": "string" },
                          "description": "List direct children of this parent task ID or key." }
                    ],
                    "responses": { "200": success(&issue_list), "400": { "description": "Unknown parent" } }
                },
                "post": {
                    "summary": "Create an issue",
                    "requestBody": request_body("#/components/schemas/IssueDraft"),
                    "responses": { "201": success(&issue_schema), "400": invalid_issue }
                }
            },
            "/v1/issues/{id}": {
                "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" },
                    "description": "Task ID or key." }],
                "get": {
                    "summary": "Read an issue by ID or key",
                    "responses": { "200": success(&issue_schema), "404": issue_not_found }
                },
                "patch": {
                    "summary": "Update an issue by ID or key",
                    "requestBody": request_body("#/components/schemas/IssuePatch"),
                    "responses": { "200": success(&issue_schema), "400": invalid_issue, "404": issue_not_found }
                }
            },
            "/v1/library/overview": { "get": { "summary": "Library counts, categories, volumes and roots" } },
            "/v1/library/categories": { "get": { "summary": "List media categories" } },
            "/v1/library/roots": { "get": { "summary": "List scan roots" } },
            "/v1/library/runs": { "get": { "summary": "Recent scan runs" } },
            "/v1/library/items": {
                "get": { "summary": "Paginated titles, filter with ?kind=&category=&genre=&status=&search=&sort=&page=&pageSize=" }
            },
            "/v1/library/items/{id}": { "get": { "summary": "One title with its seasons and files" } }
        },
        "components": {
            "schemas": {
                "Issue": { "type": "object", "required": saved_fields_required, "properties": saved_fields },
                "IssueDraft": {
                    "type": "object", "required": ["title"], "additionalProperties": false, "properties": draft_fields
                },
                "IssuePatch": {
                    "type": "object", "additionalProperties": false, "properties": patch_fields
                }
            }
        }
    })
}
