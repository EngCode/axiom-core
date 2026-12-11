/**======> Reference By Comment <======
 * ===> 01 - Open Team Database
 * ===> 02 - Schema & Compatibility
 * ===> 03 - First-Run Pilot Data
 */

import { randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { passwordHash } from './session-handlers.mjs'

//=====> Open Team Database <=====//

export function inTeamTransaction(database, work) {
  database.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    database.exec('COMMIT')
    return result
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}

export function openTeamDatabase(dataDir, { pilot = true } = {}) {
  mkdirSync(dataDir, { recursive: true })
  const database = new DatabaseSync(join(dataDir, 'team.db'))
  try {
    migrate(database)
    if (pilot) provisionPilot(database, dataDir)
    else if (database.prepare("SELECT 1 FROM workspaces WHERE id = 'pilot'").get()) {
      throw new Error('Use a company database without seeded pilot accounts')
    }
    return database
  } catch (error) {
    database.close()
    throw error
  }
}

//=====> Schema & Compatibility <=====//

//===> Add Fields to Existing Pilot Databases <===//
function addMissingColumns(database, table, columns) {
  const existing = new Set(database.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name))
  for (const [name, type] of Object.entries(columns)) {
    if (!existing.has(name)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)
  }
}

function taskTable(name) {
  return `CREATE TABLE IF NOT EXISTS ${name} (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
    title TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('backlog', 'todo', 'in_progress', 'done')),
    assignee_id TEXT REFERENCES accounts(id), updated_by TEXT NOT NULL REFERENCES accounts(id),
    updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
    description TEXT NOT NULL DEFAULT '', priority TEXT NOT NULL DEFAULT 'none', due_date TEXT,
    task_number INTEGER, workflow_status_id TEXT, checklist TEXT NOT NULL DEFAULT '[]',
    labels TEXT NOT NULL DEFAULT '[]',
    parent_id TEXT REFERENCES tasks(id) ON DELETE SET NULL
  );`
}

//===> Upgrade the Pilot Status Constraint Without Rewriting Linked Records <===//
function migrateTaskRoles(database) {
  const table = database.prepare("SELECT sql FROM sqlite_schema WHERE name = 'tasks'").get()
  if (table.sql.includes("'backlog'")) return
  database.exec('PRAGMA foreign_keys = OFF')
  try {
    inTeamTransaction(database, () => {
      database.exec(taskTable('tasks_with_backlog') + `
        INSERT INTO tasks_with_backlog
          (id, project_id, title, status, assignee_id, updated_by, updated_at, revision,
           description, priority, due_date, task_number, workflow_status_id, checklist, labels, parent_id)
        SELECT id, project_id, title, status, assignee_id, updated_by, updated_at, revision,
           description, priority, due_date, task_number, workflow_status_id, checklist, labels, parent_id FROM tasks ORDER BY rowid;
        DROP TABLE tasks;
        ALTER TABLE tasks_with_backlog RENAME TO tasks;
      `)
      if (database.prepare('PRAGMA foreign_key_check').get()) throw new Error('Team task migration would break a record link')
    })
  } finally {
    database.exec('PRAGMA foreign_keys = ON')
  }
}

function migrate(database) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS memberships (
      workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      account_id TEXT NOT NULL REFERENCES accounts(id),
      role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
      PRIMARY KEY (workspace_id, account_id)
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS team_invitations (
      id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      email TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')), expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS team_invites_workspace ON team_invitations(workspace_id);
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      name TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES accounts(id)
    );
  `)

  addMissingColumns(database, 'projects', {
    description: "TEXT NOT NULL DEFAULT ''",
    target_date: 'TEXT',
    revision: 'INTEGER NOT NULL DEFAULT 1',
    color: "TEXT NOT NULL DEFAULT 'violet' CHECK (color IN ('violet','blue','emerald','amber','rose','cyan'))",
    status: "TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','done'))",
    sort_order: 'INTEGER',
  })
  //===> Preserve the Existing Alphabetical Order on Upgrade <===//
  database.exec(`
    WITH ranked AS (
      SELECT id, ROW_NUMBER() OVER (PARTITION BY workspace_id ORDER BY name, id) - 1 AS position
      FROM projects
    ) UPDATE projects SET sort_order = ranked.position FROM ranked
      WHERE projects.id = ranked.id AND projects.sort_order IS NULL;
  `)
  database.exec(taskTable('tasks'))

  addMissingColumns(database, 'tasks', {
    description: "TEXT NOT NULL DEFAULT ''",
    priority: "TEXT NOT NULL DEFAULT 'none'",
    due_date: 'TEXT',
    task_number: 'INTEGER',
    workflow_status_id: 'TEXT',
    checklist: "TEXT NOT NULL DEFAULT '[]'",
    labels: "TEXT NOT NULL DEFAULT '[]'",
    parent_id: 'TEXT REFERENCES tasks(id) ON DELETE SET NULL',
  })

  migrateTaskRoles(database)

  //===> Assign Stable Keys to Existing Tasks <===//
  inTeamTransaction(database, () => database.exec(`
    CREATE TABLE IF NOT EXISTS team_task_counter (id INTEGER PRIMARY KEY CHECK (id = 1), value INTEGER NOT NULL);
    INSERT OR IGNORE INTO team_task_counter VALUES (1, 0);
    WITH numbered AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY rowid) + (SELECT value FROM team_task_counter) AS number
      FROM tasks WHERE task_number IS NULL
    )
    UPDATE tasks SET task_number = numbered.number FROM numbered WHERE tasks.id = numbered.id;
    UPDATE team_task_counter SET value = MAX(value, COALESCE((SELECT MAX(task_number) FROM tasks), 0));
    CREATE UNIQUE INDEX IF NOT EXISTS tasks_key ON tasks(task_number);
    CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id);
    CREATE INDEX IF NOT EXISTS tasks_parent ON tasks(parent_id);
  `))

  database.exec(`
    CREATE TABLE IF NOT EXISTS team_project_copies (
      workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      account_id TEXT NOT NULL REFERENCES accounts(id),
      operation_id TEXT NOT NULL,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      task_count INTEGER NOT NULL,
      PRIMARY KEY (workspace_id, account_id, operation_id)
    );
    CREATE TABLE IF NOT EXISTS team_workflow_statuses (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      label TEXT NOT NULL COLLATE NOCASE, role TEXT NOT NULL CHECK (role IN ('backlog', 'todo', 'in_progress', 'done')),
      UNIQUE (workspace_id, label)
    );
    CREATE TABLE IF NOT EXISTS team_milestones (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL, due_date TEXT, status TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS team_milestone_tasks (
      milestone_id TEXT NOT NULL REFERENCES team_milestones(id) ON DELETE CASCADE,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, PRIMARY KEY (milestone_id, task_id)
    );
    CREATE INDEX IF NOT EXISTS team_milestone_tasks_task ON team_milestone_tasks(task_id);
    CREATE TABLE IF NOT EXISTS team_task_comments (
      id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      account_id TEXT NOT NULL REFERENCES accounts(id), body TEXT NOT NULL, at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS team_task_comments_task ON team_task_comments(task_id, at);
    CREATE TABLE IF NOT EXISTS team_task_attachments (
      id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      name TEXT NOT NULL, contents BLOB NOT NULL, at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS team_task_attachments_task ON team_task_attachments(task_id, at);
    CREATE TABLE IF NOT EXISTS team_activity (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      project_id TEXT NOT NULL, other_project_id TEXT, task_id TEXT,
      subject TEXT NOT NULL, changes TEXT NOT NULL, actor TEXT NOT NULL, at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS team_activity_project ON team_activity(workspace_id, project_id, at);
    CREATE INDEX IF NOT EXISTS team_activity_other_project ON team_activity(workspace_id, other_project_id, at);
    CREATE INDEX IF NOT EXISTS team_activity_task ON team_activity(workspace_id, task_id, at);
    CREATE TABLE IF NOT EXISTS writing_folders (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      kind TEXT NOT NULL CHECK (kind IN ('notes', 'documents')), name TEXT NOT NULL,
      parent_id TEXT REFERENCES writing_folders(id), created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS writing_entries (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      kind TEXT NOT NULL CHECK (kind IN ('notes', 'documents')),
      title TEXT NOT NULL, content TEXT NOT NULL, tags TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      project_id TEXT REFERENCES projects(id), task_id TEXT REFERENCES tasks(id),
      folder_id TEXT REFERENCES writing_folders(id), parent_id TEXT REFERENCES writing_entries(id),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS writing_folders_workspace ON writing_folders(workspace_id, kind);
    CREATE INDEX IF NOT EXISTS writing_entries_workspace ON writing_entries(workspace_id, kind);
    CREATE TABLE IF NOT EXISTS team_saved_views (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      project_id TEXT REFERENCES projects(id),
      name TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES accounts(id),
      filters TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS team_saved_views_workspace ON team_saved_views(workspace_id);
    CREATE INDEX IF NOT EXISTS team_saved_views_project ON team_saved_views(workspace_id, project_id);
    CREATE TABLE IF NOT EXISTS team_task_blockers (
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      blocker_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      PRIMARY KEY (task_id, blocker_id)
    );
    CREATE INDEX IF NOT EXISTS team_task_blockers_blocker ON team_task_blockers(blocker_id);
  `)

  addMissingColumns(database, 'team_saved_views', {
    project_id: 'TEXT REFERENCES projects(id)',
  })
}

//=====> First-Run Pilot Data <=====//

function provisionPilot(database, dataDir) {
  if (database.prepare('SELECT 1 FROM accounts LIMIT 1').get()) return
  const credentials = [
    { email: 'admin@axiom.test', name: 'Pilot Admin', role: 'admin' },
    { email: 'member@axiom.test', name: 'Pilot Member', role: 'member' },
    { email: 'viewer@axiom.test', name: 'Pilot Viewer', role: 'viewer' },
  ].map(account => ({ ...account, password: randomBytes(18).toString('base64url') }))

  // Reserve the credentials file before committing accounts so a failed write cannot lock out the pilot.
  const credentialsPath = join(dataDir, 'credentials.json')
  database.exec('BEGIN IMMEDIATE')
  try {
    database.prepare('INSERT INTO workspaces VALUES (?, ?)').run('pilot', 'Collaboration Pilot')
    const accountInsert = database.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?, ?)')
    const memberInsert = database.prepare('INSERT INTO memberships VALUES (?, ?, ?)')
    for (const account of credentials) {
      const id = randomUUID()
      const salt = randomBytes(16).toString('hex')
      accountInsert.run(id, account.email, account.name, salt, passwordHash(account.password, salt).toString('hex'))
      memberInsert.run('pilot', id, account.role)
      if (account.role === 'admin') {
        database.prepare('INSERT INTO projects (id, workspace_id, name, created_by, sort_order) VALUES (?, ?, ?, ?, 0)')
          .run(randomUUID(), 'pilot', 'Shared pilot project', id)
      }
    }
    writeFileSync(credentialsPath, JSON.stringify(credentials, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}
