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

export function openTeamDatabase(dataDir) {
  mkdirSync(dataDir, { recursive: true })
  const database = new DatabaseSync(join(dataDir, 'team.db'))
  try {
    migrate(database)
    provisionPilot(database, dataDir)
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
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
      name TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES accounts(id)
    );
  `)

  addMissingColumns(database, 'projects', {
    description: "TEXT NOT NULL DEFAULT ''",
    target_date: 'TEXT',
    revision: 'INTEGER NOT NULL DEFAULT 1',
  })
  database.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done')),
      assignee_id TEXT REFERENCES accounts(id), updated_by TEXT NOT NULL REFERENCES accounts(id),
      updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id);
  `)

  addMissingColumns(database, 'tasks', {
    description: "TEXT NOT NULL DEFAULT ''",
    priority: "TEXT NOT NULL DEFAULT 'none'",
    due_date: 'TEXT',
  })

  database.exec(`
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
  `)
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
        database.prepare('INSERT INTO projects (id, workspace_id, name, created_by) VALUES (?, ?, ?, ?)').run(randomUUID(), 'pilot', 'Shared pilot project', id)
      }
    }
    writeFileSync(credentialsPath, JSON.stringify(credentials, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}
