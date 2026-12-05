/*======> Reference By Comment <======
 * ===> 01 - Schema
 * ===> 02 - Migration & Seed
 * ===> 03 - Workspace State
 * ===> 04 - Library Queries
 */

use std::path::Path;

use std::collections::HashMap;

use rusqlite::{params, Connection, OptionalExtension, Result};

use super::models::{
    ActivityEntry, Appearance, AppState, BackgroundSettings, Counters, Identity, Issue, LibrarySnapshot,
    MediaCopy, MediaItem, MediaKind,
    MediaProgress, Note, Project, ProjectCost, TimeEntry, Volume,
};

pub const SCHEMA_VERSION: i64 = 4;

/// Shape version of the workspace snapshot exchanged with the frontend.
/// Keep this in sync with `APP_VERSION` in `src/lib/data.ts`; it is not the
/// SQLite schema version.
pub const STATE_VERSION: u32 = 1;

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    key         TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color       TEXT NOT NULL,
    status      TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    target_date TEXT
);

CREATE TABLE IF NOT EXISTS issues (
    id           TEXT PRIMARY KEY,
    key          TEXT NOT NULL UNIQUE,
    title        TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL,
    priority     TEXT NOT NULL,
    project_id   TEXT REFERENCES projects(id) ON DELETE SET NULL,
    labels       TEXT NOT NULL DEFAULT '[]',
    due_date     TEXT,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_issues_status  ON issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_due     ON issues(due_date);
CREATE INDEX IF NOT EXISTS idx_issues_project ON issues(project_id);
CREATE INDEX IF NOT EXISTS idx_issues_updated ON issues(updated_at);

CREATE TABLE IF NOT EXISTS notes (
    id         TEXT PRIMARY KEY,
    title      TEXT NOT NULL,
    content    TEXT NOT NULL DEFAULT '',
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    tags       TEXT NOT NULL DEFAULT '[]',
    pinned     INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_updated ON notes(updated_at);
CREATE INDEX IF NOT EXISTS idx_notes_pinned  ON notes(pinned);

CREATE TABLE IF NOT EXISTS activity (
    id      TEXT PRIMARY KEY,
    kind    TEXT NOT NULL,
    message TEXT NOT NULL,
    at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS counters (
    name  TEXT PRIMARY KEY,
    value INTEGER NOT NULL
);

-- Library module (schema prepared before its UI exists).
CREATE TABLE IF NOT EXISTS media_kinds (
    id            TEXT PRIMARY KEY,
    key           TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    icon          TEXT NOT NULL,
    color         TEXT NOT NULL,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    hidden        INTEGER NOT NULL DEFAULT 0,
    progress_unit TEXT NOT NULL DEFAULT 'none',
    fields_json   TEXT NOT NULL DEFAULT '[]',
    created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media_categories (
    id         TEXT PRIMARY KEY,
    key        TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    hidden     INTEGER NOT NULL DEFAULT 0,
    applies_to TEXT NOT NULL DEFAULT '["movies","series"]',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media_items (
    id                  TEXT PRIMARY KEY,
    kind_id             TEXT NOT NULL REFERENCES media_kinds(id),
    title               TEXT NOT NULL,
    sort_title          TEXT,
    original_title      TEXT,
    year                INTEGER,
    status              TEXT NOT NULL,
    rating              REAL,
    notes               TEXT NOT NULL DEFAULT '',
    attributes_json     TEXT NOT NULL DEFAULT '{}',
    cover_path          TEXT,
    provider_ids_json   TEXT NOT NULL DEFAULT '{}',
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL,
    category_id         TEXT REFERENCES media_categories(id) ON DELETE SET NULL,
    genre               TEXT,
    external_key        TEXT,
    folder_path         TEXT,
    primary_path        TEXT,
    copy_count          INTEGER NOT NULL DEFAULT 0,
    episode_count       INTEGER NOT NULL DEFAULT 0,
    season_count        INTEGER NOT NULL DEFAULT 0,
    total_size_bytes    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_media_items_kind   ON media_items(kind_id);
CREATE INDEX IF NOT EXISTS idx_media_items_status ON media_items(status);
CREATE INDEX IF NOT EXISTS idx_media_items_title  ON media_items(title);
CREATE INDEX IF NOT EXISTS idx_media_items_browse ON media_items(kind_id, category_id, sort_title);
CREATE UNIQUE INDEX IF NOT EXISTS idx_media_items_key
    ON media_items(kind_id, external_key) WHERE external_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS volumes (
    id             TEXT PRIMARY KEY,
    label          TEXT NOT NULL,
    volume_guid    TEXT,
    serial         TEXT,
    capacity_bytes INTEGER,
    mount_path     TEXT,
    type           TEXT NOT NULL DEFAULT 'external',
    last_seen_at   TEXT
);

CREATE TABLE IF NOT EXISTS scan_roots (
    id           TEXT PRIMARY KEY,
    path         TEXT NOT NULL UNIQUE,
    volume_id    TEXT REFERENCES volumes(id) ON DELETE SET NULL,
    kind         TEXT NOT NULL DEFAULT 'auto',
    category_id  TEXT REFERENCES media_categories(id) ON DELETE SET NULL,
    depth        INTEGER NOT NULL DEFAULT 0,
    genre_level  INTEGER NOT NULL DEFAULT 0,
    last_scan_at TEXT,
    created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scan_runs (
    id          TEXT PRIMARY KEY,
    started_at  TEXT NOT NULL,
    finished_at TEXT,
    kind        TEXT NOT NULL,
    status      TEXT NOT NULL,
    root_count  INTEGER NOT NULL DEFAULT 0,
    item_count  INTEGER NOT NULL DEFAULT 0,
    copy_count  INTEGER NOT NULL DEFAULT 0,
    message     TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS media_copies (
    id            TEXT PRIMARY KEY,
    item_id       TEXT NOT NULL REFERENCES media_items(id) ON DELETE CASCADE,
    volume_id     TEXT NOT NULL REFERENCES volumes(id) ON DELETE CASCADE,
    rel_path      TEXT NOT NULL,
    size_bytes    INTEGER,
    quality       TEXT,
    source        TEXT,
    hash          TEXT,
    first_seen_at TEXT NOT NULL,
    last_seen_at  TEXT,
    missing_at    TEXT,
    season_number INTEGER,
    season_label  TEXT,
    episode       INTEGER,
    UNIQUE(volume_id, rel_path)
);
CREATE INDEX IF NOT EXISTS idx_copies_item   ON media_copies(item_id);
CREATE INDEX IF NOT EXISTS idx_copies_volume ON media_copies(volume_id);

CREATE TABLE IF NOT EXISTS media_progress (
    item_id    TEXT PRIMARY KEY REFERENCES media_items(id) ON DELETE CASCADE,
    unit       TEXT NOT NULL,
    position   REAL NOT NULL DEFAULT 0,
    total      REAL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
    id   TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS media_tags (
    item_id TEXT NOT NULL REFERENCES media_items(id) ON DELETE CASCADE,
    tag_id  TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (item_id, tag_id)
);
"#;

/// Suggested kinds; users can rename, hide or add more later. `INSERT OR IGNORE`
/// means editing them in the app is never overwritten by a migration.
const KIND_SEEDS: &[(&str, &str, &str, &str, i64, &str, &str)] = &[
    ("movies", "Movies", "film", "blue", 0, "none", r#"[{"key":"resolution","label":"Resolution","type":"select","options":["480p","720p","1080p","2160p"]}]"#),
    ("series", "Series", "tv", "violet", 1, "episode", r#"[{"key":"sub_or_dub","label":"Sub or dub","type":"select","options":["Sub","Dub","Both"]}]"#),
    ("games", "Games", "gamepad", "emerald", 3, "hour", r#"[{"key":"platform","label":"Platform","type":"select","options":["PC","PS5","Xbox","Switch"]},{"key":"playtime","label":"Playtime (h)","type":"number"}]"#),
    ("books", "Books", "book-open", "amber", 4, "page", r#"[{"key":"author","label":"Author","type":"text"},{"key":"pages","label":"Pages","type":"number"}]"#),
    ("music", "Music", "music", "cyan", 5, "none", r#"[{"key":"artist","label":"Artist","type":"text"}]"#),
];

/// Categories are rows, not an enum: adding Korean, Turkish or Documentary later
/// is a single insert and needs no migration.
const CATEGORY_SEEDS: &[(&str, &str, i64, &str)] = &[
    ("english", "English", 0, r#"["movies","series"]"#),
    ("arabic", "Arabic", 1, r#"["movies","series"]"#),
    ("anime", "Anime", 2, r#"["movies","series"]"#),
];

//=====> Migration & Seed <=====//

pub fn open(path: &Path) -> Result<Connection> {
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }

    let connection = Connection::open(path)?;
    connection.pragma_update(None, "journal_mode", "WAL")?;
    connection.pragma_update(None, "synchronous", "NORMAL")?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    // Imports are one big transaction. Keeping SQLite's scratch space in memory
    // avoids SQLITE_CANTOPEN when the OS temp folder is locked down.
    connection.pragma_update(None, "temp_store", "MEMORY")?;
    migrate(&connection)?;
    Ok(connection)
}

fn migrate(connection: &Connection) -> Result<()> {
    let version: i64 = connection.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if version < 1 {
        connection.execute_batch(SCHEMA)?;
        seed_media_kinds(connection)?;
        seed_categories(connection)?;
        connection.pragma_update(None, "user_version", SCHEMA_VERSION)?;
        return Ok(());
    }
    if version < 2 {
        migrate_v2(connection)?;
    }
    if version < 3 {
        if !column_exists(connection, "media_items", "genre")? {
            connection.execute_batch("ALTER TABLE media_items ADD COLUMN genre TEXT")?;
        }
        connection.pragma_update(None, "user_version", SCHEMA_VERSION)?;
    }
    if version < 4 {
        if !column_exists(connection, "scan_roots", "genre_level")? {
            connection.execute_batch("ALTER TABLE scan_roots ADD COLUMN genre_level INTEGER NOT NULL DEFAULT 0")?;
        }
        connection.pragma_update(None, "user_version", SCHEMA_VERSION)?;
    }
    Ok(())
}

/// Schema v2 adds categories, scan roots, scan runs and the aggregate columns the
/// paginated Library reads. Existing library rows are kept; the rebuild command
/// is what replaces per-episode rows with one row per series.
const SCHEMA_V2: &str = r#"
CREATE TABLE IF NOT EXISTS media_categories (
    id         TEXT PRIMARY KEY,
    key        TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    hidden     INTEGER NOT NULL DEFAULT 0,
    applies_to TEXT NOT NULL DEFAULT '["movies","series"]',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scan_roots (
    id           TEXT PRIMARY KEY,
    path         TEXT NOT NULL UNIQUE,
    volume_id    TEXT REFERENCES volumes(id) ON DELETE SET NULL,
    kind         TEXT NOT NULL DEFAULT 'auto',
    category_id  TEXT REFERENCES media_categories(id) ON DELETE SET NULL,
    depth        INTEGER NOT NULL DEFAULT 0,
    genre_level  INTEGER NOT NULL DEFAULT 0,
    last_scan_at TEXT,
    created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scan_runs (
    id          TEXT PRIMARY KEY,
    started_at  TEXT NOT NULL,
    finished_at TEXT,
    kind        TEXT NOT NULL,
    status      TEXT NOT NULL,
    root_count  INTEGER NOT NULL DEFAULT 0,
    item_count  INTEGER NOT NULL DEFAULT 0,
    copy_count  INTEGER NOT NULL DEFAULT 0,
    message     TEXT NOT NULL DEFAULT ''
);
"#;

const SCHEMA_V2_INDEXES: &str = r#"
CREATE INDEX IF NOT EXISTS idx_media_items_browse ON media_items(kind_id, category_id, sort_title);
CREATE UNIQUE INDEX IF NOT EXISTS idx_media_items_key
    ON media_items(kind_id, external_key) WHERE external_key IS NOT NULL;
"#;

const MEDIA_ITEM_V2_COLUMNS: &[(&str, &str)] = &[
    ("category_id", "TEXT REFERENCES media_categories(id) ON DELETE SET NULL"),
    ("external_key", "TEXT"),
    ("folder_path", "TEXT"),
    ("primary_path", "TEXT"),
    ("copy_count", "INTEGER NOT NULL DEFAULT 0"),
    ("episode_count", "INTEGER NOT NULL DEFAULT 0"),
    ("season_count", "INTEGER NOT NULL DEFAULT 0"),
    ("total_size_bytes", "INTEGER NOT NULL DEFAULT 0"),
];

const MEDIA_COPY_V2_COLUMNS: &[(&str, &str)] = &[
    ("season_number", "INTEGER"),
    ("season_label", "TEXT"),
    ("episode", "INTEGER"),
];

fn column_exists(connection: &Connection, table: &str, column: &str) -> Result<bool> {
    let mut statement = connection.prepare(&format!("PRAGMA table_info({table})"))?;
    let mut rows = statement.query([])?;
    while let Some(row) = rows.next()? {
        let name: String = row.get(1)?;
        if name == column {
            return Ok(true);
        }
    }
    Ok(false)
}

fn migrate_v2(connection: &Connection) -> Result<()> {
    connection.execute_batch(SCHEMA_V2)?;
    for &(column, definition) in MEDIA_ITEM_V2_COLUMNS {
        if !column_exists(connection, "media_items", column)? {
            connection.execute_batch(&format!(
                "ALTER TABLE media_items ADD COLUMN {column} {definition}"
            ))?;
        }
    }
    for &(column, definition) in MEDIA_COPY_V2_COLUMNS {
        if !column_exists(connection, "media_copies", column)? {
            connection.execute_batch(&format!(
                "ALTER TABLE media_copies ADD COLUMN {column} {definition}"
            ))?;
        }
    }

    connection.execute_batch(SCHEMA_V2_INDEXES)?;

    seed_categories(connection)?;

    //===> Retire The Standalone Anime Kind <===//
    // Anime is a category under Movies and Series now. Any legacy rows move to
    // Series/Anime so nothing is orphaned.
    connection.execute(
        "UPDATE media_items SET kind_id = 'kind-series', category_id = 'cat-anime'
         WHERE kind_id = 'kind-anime'",
        [],
    )?;
    connection.execute(
        "UPDATE media_kinds SET hidden = 1 WHERE key = 'anime'",
        [],
    )?;

    seed_scan_roots_from_copies(connection)?;
    Ok(())
}

fn seed_categories(connection: &Connection) -> Result<()> {
    for &(key, name, order, applies_to) in CATEGORY_SEEDS {
        connection.execute(
            "INSERT OR IGNORE INTO media_categories
                (id, key, name, sort_order, hidden, applies_to, created_at)
             VALUES (?1, ?2, ?3, ?4, 0, ?5, datetime('now'))",
            params![format!("cat-{key}"), key, name, order, applies_to],
        )?;
    }
    Ok(())
}

/// Best-effort adoption of the folders the pre-v2 scanner already indexed, so the
/// rebuild button has roots without asking the user to re-add them by hand.
fn seed_scan_roots_from_copies(connection: &Connection) -> Result<()> {
    let existing: i64 =
        connection.query_row("SELECT COUNT(*) FROM scan_roots", [], |row| row.get(0))?;
    if existing > 0 {
        return Ok(());
    }

    let mut statement = connection.prepare(
        "SELECT c.volume_id, v.mount_path, v.label, v.type,
                substr(c.rel_path, 1, instr(c.rel_path, '/') - 1) AS top
         FROM media_copies c
         JOIN volumes v ON v.id = c.volume_id
         WHERE instr(c.rel_path, '/') > 0
         GROUP BY c.volume_id, top",
    )?;
    let rows = statement
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, Option<String>>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        })?
        .collect::<Result<Vec<_>>>()?;

    for (volume_id, mount_path, label, volume_type, top) in rows {
        let Some(mount) = mount_path.filter(|value| !value.is_empty()) else {
            continue;
        };
        let base = std::path::Path::new(&mount)
            .join(&top)
            .to_string_lossy()
            .into_owned();
        let lower = top.to_ascii_lowercase();
        let (kind, category) = if lower.contains("anim") {
            ("series", Some("cat-anime"))
        } else if lower.contains("series") || lower.contains("shows") {
            ("series", None)
        } else {
            ("movies", None)
        };
        let root_id = format!("root-{}", crate::library_scan::stable_id(&base));
        let _ = connection.execute(
            "INSERT OR IGNORE INTO scan_roots
                (id, path, volume_id, kind, category_id, depth, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, 0, datetime('now'))",
            params![root_id, base, volume_id, kind, category],
        );
        let _ = (label, volume_type);
    }
    Ok(())
}

fn seed_media_kinds(connection: &Connection) -> Result<()> {
    for &(key, name, icon, color, order, unit, fields) in KIND_SEEDS {
        connection.execute(
            "INSERT OR IGNORE INTO media_kinds
                (id, key, name, icon, color, sort_order, hidden, progress_unit, fields_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?8, datetime('now'))",
            params![format!("kind-{key}"), key, name, icon, color, order, unit, fields],
        )?;
    }
    Ok(())
}

fn meta_value(connection: &Connection, key: &str) -> Result<Option<String>> {
    connection
        .query_row("SELECT value FROM meta WHERE key = ?1", params![key], |row| row.get(0))
        .optional()
}

fn set_meta(connection: &Connection, key: &str, value: &str) -> Result<()> {
    connection.execute(
        "INSERT INTO meta (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

/// Returns `None` until the app has saved its first snapshot; the frontend then
/// seeds the database itself.
//=====> Workspace State <=====//

pub fn load_state(connection: &Connection) -> Result<Option<AppState>> {
    if meta_value(connection, "initialized")?.as_deref() != Some("1") {
        return Ok(None);
    }

    let theme = meta_value(connection, "theme")?.unwrap_or_else(|| "classic".to_string());
    let sidebar_collapsed = meta_value(connection, "sidebarCollapsed")?.as_deref() == Some("1");

    let identity = Identity {
        app_name: meta_value(connection, "identity.appName")?
            .unwrap_or_else(|| "Axiom Core".to_string()),
        workspace_name: meta_value(connection, "identity.workspaceName")?
            .unwrap_or_else(|| "Personal".to_string()),
        owner_name: meta_value(connection, "identity.ownerName")?
            .unwrap_or_else(|| "Abdullah".to_string()),
    };

    let mut project_stmt = connection.prepare(
        "SELECT id, name, key, description, color, status, created_at, target_date
         FROM projects ORDER BY rowid",
    )?;
    let mut projects = project_stmt
        .query_map([], |row| {
            Ok(Project {
                id: row.get(0)?,
                name: row.get(1)?,
                key: row.get(2)?,
                description: row.get(3)?,
                color: row.get(4)?,
                status: row.get(5)?,
                created_at: row.get(6)?,
                target_date: row.get(7)?,
                currency: "USD".to_string(),
                estimated_cost: None,
                actual_cost: None,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let project_costs: HashMap<String, ProjectCost> = meta_value(connection, "projectCosts")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    for project in &mut projects {
        if let Some(cost) = project_costs.get(&project.id) {
            project.currency = if cost.currency.is_empty() {
                "USD".to_string()
            } else {
                cost.currency.clone()
            };
            project.estimated_cost = cost.estimated_cost;
            project.actual_cost = cost.actual_cost;
        }
    }

    let mut issue_stmt = connection.prepare(
        "SELECT id, key, title, description, status, priority, project_id, labels,
                due_date, created_at, updated_at, completed_at
         FROM issues ORDER BY rowid",
    )?;
    let issues = issue_stmt
        .query_map([], |row| {
            let labels_json: String = row.get(7)?;
            Ok(Issue {
                id: row.get(0)?,
                key: row.get(1)?,
                title: row.get(2)?,
                description: row.get(3)?,
                status: row.get(4)?,
                priority: row.get(5)?,
                project_id: row.get(6)?,
                labels: serde_json::from_str(&labels_json).unwrap_or_default(),
                due_date: row.get(8)?,
                created_at: row.get(9)?,
                updated_at: row.get(10)?,
                completed_at: row.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let mut note_stmt = connection.prepare(
        "SELECT id, title, content, project_id, tags, pinned, created_at, updated_at
         FROM notes ORDER BY rowid",
    )?;
    let notes = note_stmt
        .query_map([], |row| {
            let tags_json: String = row.get(4)?;
            Ok(Note {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                project_id: row.get(3)?,
                tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                pinned: row.get::<_, i64>(5)? != 0,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let mut activity_stmt =
        connection.prepare("SELECT id, kind, message, at FROM activity ORDER BY rowid")?;
    let activity = activity_stmt
        .query_map([], |row| {
            Ok(ActivityEntry {
                id: row.get(0)?,
                kind: row.get(1)?,
                message: row.get(2)?,
                at: row.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let issue_extras = meta_value(connection, "issueExtras")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let task_links = meta_value(connection, "taskLinks")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let documents = meta_value(connection, "documents")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let milestones = meta_value(connection, "milestones")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let folders = meta_value(connection, "folders")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let note_folders = meta_value(connection, "noteFolders")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();
    let time_entries = meta_value(connection, "timeEntries")?
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or_default();

    let appearance = Appearance {
        background: BackgroundSettings {
            kind: meta_value(connection, "appearance.backgroundKind")?
                .unwrap_or_else(|| "none".to_string()),
            image_url: meta_value(connection, "appearance.imageUrl")?.unwrap_or_default(),
            opacity: meta_value(connection, "appearance.opacity")?
                .and_then(|value| value.parse::<f64>().ok())
                .unwrap_or(0.18),
            scope: meta_value(connection, "appearance.scope")?
                .unwrap_or_else(|| "window".to_string()),
        },
        page_backgrounds: meta_value(connection, "appearance.pageBackgrounds")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_default(),
    };
    let issue_counter = connection
        .query_row("SELECT value FROM counters WHERE name = 'issue'", [], |row| row.get(0))
        .optional()?
        .unwrap_or(0);

    Ok(Some(AppState {
        version: STATE_VERSION,
        identity,
        appearance,
        theme,
        sidebar_collapsed,
        projects,
        issues,
        notes,
        documents,
        milestones,
        folders,
        note_folders,
        issue_extras,
        workflow_statuses: meta_value(connection, "workflowStatuses")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_default(),
        workflow_status_order: meta_value(connection, "workflowStatusOrder")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_default(),
        task_links,
        activity,
        history: meta_value(connection, "history")?
            .and_then(|value| serde_json::from_str(&value).ok())
            .unwrap_or_default(),
        time_entries,
        counters: Counters {
            issue: issue_counter,
        },
    }))
}

/// Mirrors the frontend snapshot into SQLite in one transaction. The media tables
/// are intentionally untouched until the Library UI owns them.
pub fn save_state(connection: &mut Connection, state: &AppState) -> Result<()> {
    let transaction = connection.transaction()?;

    transaction.execute("DELETE FROM issues", [])?;
    transaction.execute("DELETE FROM notes", [])?;
    transaction.execute("DELETE FROM activity", [])?;
    transaction.execute("DELETE FROM projects", [])?;

    for project in &state.projects {
        transaction.execute(
            "INSERT INTO projects (id, name, key, description, color, status, created_at, target_date)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                project.id,
                project.name,
                project.key,
                project.description,
                project.color,
                project.status,
                project.created_at,
                project.target_date
            ],
        )?;
    }

    for issue in &state.issues {
        let labels = serde_json::to_string(&issue.labels).unwrap_or_else(|_| "[]".to_string());
        transaction.execute(
            "INSERT INTO issues
                (id, key, title, description, status, priority, project_id, labels,
                 due_date, created_at, updated_at, completed_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                issue.id,
                issue.key,
                issue.title,
                issue.description,
                issue.status,
                issue.priority,
                issue.project_id,
                labels,
                issue.due_date,
                issue.created_at,
                issue.updated_at,
                issue.completed_at
            ],
        )?;
    }

    for note in &state.notes {
        let tags = serde_json::to_string(&note.tags).unwrap_or_else(|_| "[]".to_string());
        transaction.execute(
            "INSERT INTO notes
                (id, title, content, project_id, tags, pinned, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                note.id,
                note.title,
                note.content,
                note.project_id,
                tags,
                if note.pinned { 1 } else { 0 },
                note.created_at,
                note.updated_at
            ],
        )?;
    }

    for entry in &state.activity {
        transaction.execute(
            "INSERT INTO activity (id, kind, message, at) VALUES (?1, ?2, ?3, ?4)",
            params![entry.id, entry.kind, entry.message, entry.at],
        )?;
    }

    transaction.execute(
        "INSERT INTO counters (name, value) VALUES ('issue', ?1)
         ON CONFLICT(name) DO UPDATE SET value = excluded.value",
        params![state.counters.issue],
    )?;

    set_meta(
        &transaction,
        "documents",
        &serde_json::to_string(&state.documents).unwrap_or_else(|_| "[]".to_string()),
    )?;
    set_meta(
        &transaction,
        "milestones",
        &serde_json::to_string(&state.milestones).unwrap_or_else(|_| "[]".to_string()),
    )?;
    set_meta(
        &transaction,
        "folders",
        &serde_json::to_string(&state.folders).unwrap_or_else(|_| "[]".to_string()),
    )?;
    set_meta(
        &transaction,
        "noteFolders",
        &serde_json::to_string(&state.note_folders).unwrap_or_else(|_| "{}".to_string()),
    )?;

    let project_costs: HashMap<String, ProjectCost> = state
        .projects
        .iter()
        .map(|project| {
            (
                project.id.clone(),
                ProjectCost {
                    currency: project.currency.clone(),
                    estimated_cost: project.estimated_cost,
                    actual_cost: project.actual_cost,
                },
            )
        })
        .collect();
    set_meta(
        &transaction,
        "projectCosts",
        &serde_json::to_string(&project_costs).unwrap_or_else(|_| "{}".to_string()),
    )?;
    set_meta(
        &transaction,
        "timeEntries",
        &serde_json::to_string(&state.time_entries).unwrap_or_else(|_| "[]".to_string()),
    )?;

    set_meta(
        &transaction,
        "issueExtras",
        &serde_json::to_string(&state.issue_extras).unwrap_or_else(|_| "{}".to_string()),
    )?;
    set_meta(
        &transaction,
        "workflowStatuses",
        &serde_json::to_string(&state.workflow_statuses).unwrap_or_else(|_| "[]".to_string()),
    )?;
    set_meta(
        &transaction,
        "workflowStatusOrder",
        &serde_json::to_string(&state.workflow_status_order).unwrap_or_else(|_| "[]".to_string()),
    )?;
    set_meta(
        &transaction,
        "taskLinks",
        &serde_json::to_string(&state.task_links).unwrap_or_else(|_| "{}".to_string()),
    )?;

    set_meta(
        &transaction,
        "history",
        &serde_json::to_string(&state.history).unwrap_or_else(|_| "[]".to_string()),
    )?;
    set_meta(&transaction, "theme", &state.theme)?;
    set_meta(&transaction, "identity.appName", &state.identity.app_name)?;
    set_meta(
        &transaction,
        "identity.workspaceName",
        &state.identity.workspace_name,
    )?;
    set_meta(&transaction, "identity.ownerName", &state.identity.owner_name)?;
    set_meta(
        &transaction,
        "appearance.backgroundKind",
        &state.appearance.background.kind,
    )?;
    set_meta(
        &transaction,
        "appearance.imageUrl",
        &state.appearance.background.image_url,
    )?;
    set_meta(
        &transaction,
        "appearance.opacity",
        &state.appearance.background.opacity.to_string(),
    )?;
    set_meta(
        &transaction,
        "appearance.scope",
        &state.appearance.background.scope,
    )?;
    set_meta(
        &transaction,
        "appearance.pageBackgrounds",
        &serde_json::to_string(&state.appearance.page_backgrounds)
            .unwrap_or_else(|_| "{}".to_string()),
    )?;
    set_meta(
        &transaction,
        "sidebarCollapsed",
        if state.sidebar_collapsed { "1" } else { "0" },
    )?;
    set_meta(&transaction, "initialized", "1")?;

    transaction.commit()
}
fn json_value(raw: String) -> serde_json::Value {
    serde_json::from_str(&raw).unwrap_or(serde_json::Value::Null)
}

/// Reads the Library tables. The workspace snapshot and the library are separate
/// on purpose: media rows will be written by the scanner, not by the UI snapshot.
//=====> Library Queries <=====//

pub fn load_library(connection: &Connection) -> Result<LibrarySnapshot> {
    let mut kind_stmt = connection.prepare(
        "SELECT id, key, name, icon, color, sort_order, hidden, progress_unit, fields_json
         FROM media_kinds ORDER BY sort_order, name",
    )?;
    let kinds = kind_stmt
        .query_map([], |row| {
            let fields: String = row.get(8)?;
            Ok(MediaKind {
                id: row.get(0)?,
                key: row.get(1)?,
                name: row.get(2)?,
                icon: row.get(3)?,
                color: row.get(4)?,
                sort_order: row.get(5)?,
                hidden: row.get::<_, i64>(6)? != 0,
                progress_unit: row.get(7)?,
                fields: json_value(fields),
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let mut item_stmt = connection.prepare(
        "SELECT id, kind_id, title, sort_title, original_title, year, status, rating, notes,
                attributes_json, cover_path, provider_ids_json, created_at, updated_at,
                category_id, external_key, folder_path, primary_path,
                copy_count, episode_count, season_count, total_size_bytes
         FROM media_items ORDER BY updated_at DESC, title",
    )?;
    let items = item_stmt
        .query_map([], |row| {
            let attributes: String = row.get(9)?;
            let providers: String = row.get(11)?;
            Ok(MediaItem {
                id: row.get(0)?,
                kind_id: row.get(1)?,
                title: row.get(2)?,
                sort_title: row.get(3)?,
                original_title: row.get(4)?,
                year: row.get(5)?,
                status: row.get(6)?,
                rating: row.get(7)?,
                notes: row.get(8)?,
                attributes: json_value(attributes),
                cover_path: row.get(10)?,
                provider_ids: json_value(providers),
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
                category_id: row.get(14)?,
                external_key: row.get(15)?,
                folder_path: row.get(16)?,
                primary_path: row.get(17)?,
                copy_count: row.get(18)?,
                episode_count: row.get(19)?,
                season_count: row.get(20)?,
                total_size_bytes: row.get(21)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let mut copy_stmt = connection.prepare(
        "SELECT id, item_id, volume_id, rel_path, size_bytes, quality, source, hash,
                first_seen_at, last_seen_at, missing_at
         FROM media_copies ORDER BY first_seen_at",
    )?;
    let copies = copy_stmt
        .query_map([], |row| {
            Ok(MediaCopy {
                id: row.get(0)?,
                item_id: row.get(1)?,
                volume_id: row.get(2)?,
                rel_path: row.get(3)?,
                size_bytes: row.get(4)?,
                quality: row.get(5)?,
                source: row.get(6)?,
                hash: row.get(7)?,
                first_seen_at: row.get(8)?,
                last_seen_at: row.get(9)?,
                missing_at: row.get(10)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let mut volume_stmt = connection.prepare(
        "SELECT id, label, volume_guid, serial, capacity_bytes, mount_path, type, last_seen_at
         FROM volumes ORDER BY label",
    )?;
    let volumes = volume_stmt
        .query_map([], |row| {
            Ok(Volume {
                id: row.get(0)?,
                label: row.get(1)?,
                volume_guid: row.get(2)?,
                serial: row.get(3)?,
                capacity_bytes: row.get(4)?,
                mount_path: row.get(5)?,
                volume_type: row.get(6)?,
                last_seen_at: row.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    let mut progress_stmt = connection.prepare(
        "SELECT item_id, unit, position, total, updated_at FROM media_progress",
    )?;
    let progress = progress_stmt
        .query_map([], |row| {
            Ok(MediaProgress {
                item_id: row.get(0)?,
                unit: row.get(1)?,
                position: row.get(2)?,
                total: row.get(3)?,
                updated_at: row.get(4)?,
            })
        })?
        .collect::<Result<Vec<_>>>()?;

    Ok(LibrarySnapshot {
        kinds,
        items,
        copies,
        volumes,
        progress,
    })
}

pub fn upsert_volume(connection: &Connection, volume: &Volume) -> Result<()> {
    connection.execute(
        "INSERT INTO volumes (id, label, volume_guid, serial, capacity_bytes, mount_path, type, last_seen_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
            label = excluded.label,
            volume_guid = excluded.volume_guid,
            serial = excluded.serial,
            capacity_bytes = excluded.capacity_bytes,
            mount_path = excluded.mount_path,
            type = excluded.type,
            last_seen_at = excluded.last_seen_at",
        params![
            volume.id,
            volume.label,
            volume.volume_guid,
            volume.serial,
            volume.capacity_bytes,
            volume.mount_path,
            volume.volume_type,
            volume.last_seen_at
        ],
    )?;
    Ok(())
}

pub fn upsert_media_item(connection: &Connection, item: &MediaItem) -> Result<()> {
    let attributes = serde_json::to_string(&item.attributes).unwrap_or_else(|_| "{}".to_string());
    let providers = serde_json::to_string(&item.provider_ids).unwrap_or_else(|_| "{}".to_string());

    connection.execute(
        "INSERT INTO media_items
            (id, kind_id, title, sort_title, original_title, year, status, rating, notes,
             attributes_json, cover_path, provider_ids_json, created_at, updated_at,
             category_id, external_key, folder_path, primary_path,
             copy_count, episode_count, season_count, total_size_bytes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14,
                 ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)
         ON CONFLICT(id) DO UPDATE SET
            kind_id = excluded.kind_id,
            title = excluded.title,
            sort_title = excluded.sort_title,
            original_title = excluded.original_title,
            year = excluded.year,
            status = excluded.status,
            rating = excluded.rating,
            notes = excluded.notes,
            attributes_json = excluded.attributes_json,
            cover_path = excluded.cover_path,
            provider_ids_json = excluded.provider_ids_json,
            updated_at = excluded.updated_at,
            category_id = excluded.category_id,
            external_key = excluded.external_key,
            folder_path = excluded.folder_path,
            primary_path = excluded.primary_path,
            copy_count = excluded.copy_count,
            episode_count = excluded.episode_count,
            season_count = excluded.season_count,
            total_size_bytes = excluded.total_size_bytes",
        params![
            item.id,
            item.kind_id,
            item.title,
            item.sort_title,
            item.original_title,
            item.year,
            item.status,
            item.rating,
            item.notes,
            attributes,
            item.cover_path,
            providers,
            item.created_at,
            item.updated_at,
            item.category_id,
            item.external_key,
            item.folder_path,
            item.primary_path,
            item.copy_count,
            item.episode_count,
            item.season_count,
            item.total_size_bytes
        ],
    )?;
    Ok(())
}

pub fn attach_media_copy(connection: &Connection, copy: &MediaCopy) -> Result<()> {
    connection.execute(
        "INSERT INTO media_copies
            (id, item_id, volume_id, rel_path, size_bytes, quality, source, hash,
             first_seen_at, last_seen_at, missing_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
         ON CONFLICT(id) DO UPDATE SET
            item_id = excluded.item_id,
            volume_id = excluded.volume_id,
            rel_path = excluded.rel_path,
            size_bytes = excluded.size_bytes,
            quality = excluded.quality,
            source = excluded.source,
            hash = excluded.hash,
            last_seen_at = excluded.last_seen_at,
            missing_at = excluded.missing_at",
        params![
            copy.id,
            copy.item_id,
            copy.volume_id,
            copy.rel_path,
            copy.size_bytes,
            copy.quality,
            copy.source,
            copy.hash,
            copy.first_seen_at,
            copy.last_seen_at,
            copy.missing_at
        ],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_two_databases_gain_the_optional_genre_column() {
        let connection = Connection::open_in_memory().unwrap();
        migrate(&connection).unwrap();
        connection.execute_batch(
            "ALTER TABLE media_items DROP COLUMN genre; PRAGMA user_version = 2;",
        ).unwrap();
        migrate(&connection).unwrap();
        assert!(column_exists(&connection, "media_items", "genre").unwrap());
    }

    #[test]
    fn loaded_state_uses_the_frontend_version() {
        let connection = Connection::open_in_memory().unwrap();
        migrate(&connection).unwrap();
        connection
            .execute(
                "INSERT INTO meta (key, value) VALUES ('initialized', '1')",
                [],
            )
            .unwrap();

        let state = load_state(&connection).unwrap().expect("initialized state");

        // The SQLite schema has its own version and the frontend snapshot stays at 1.
        // Returning SCHEMA_VERSION here made the UI ignore every external write.
        assert_eq!(state.version, STATE_VERSION);
        assert_eq!(state.version, 1);
        assert_ne!(state.version as i64, SCHEMA_VERSION);
    }
}
