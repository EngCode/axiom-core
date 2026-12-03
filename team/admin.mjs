/**======> Reference By Comment <======
 * ===> 01 - Provisioning
 * ===> 02 - Backup and Recovery
 */

import { randomUUID } from 'node:crypto'
import { closeSync, mkdirSync, openSync, unlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { inTeamTransaction, openTeamDatabase } from './db.mjs'
import { teamDeployment } from './deployment.mjs'
import { issueInvitation } from './invitation-handlers.mjs'

//=====> Provisioning <=====//

function bootstrap(config, name, email) {
  if (!config.production || !name?.trim() || name.trim().length > 100 || !email) {
    throw new Error('Configure a company HTTPS deployment and provide a workspace name and admin email')
  }
  const database = openTeamDatabase(config.dataDir, { pilot: false })
  try {
    return inTeamTransaction(database, () => {
      const workspace = randomUUID()
      database.prepare('INSERT INTO workspaces VALUES (?, ?)').run(workspace, name.trim())
      return issueInvitation(database, workspace, { email, role: 'admin' }, config.publicOrigin)
    })
  } finally {
    database.close()
  }
}

//=====> Backup and Recovery <=====//

function verifyTeamDatabase(database) {
  if (database.prepare('PRAGMA quick_check').get().quick_check !== 'ok' ||
      !database.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'workspaces'").get()) {
    throw new Error('Choose a valid Team database')
  }
}

function snapshot(database, destination) {
  closeSync(openSync(destination, 'wx', 0o600))
  try {
    database.prepare('VACUUM INTO ?').run(destination)
  } catch (error) {
    unlinkSync(destination)
    throw error
  }
}

function backup(dataDir, target) {
  const source = new DatabaseSync(join(dataDir, 'team.db'), { readOnly: true })
  try {
    verifyTeamDatabase(source)
    snapshot(source, resolve(target))
  } finally {
    source.close()
  }
}

function restore(sourcePath, destinationDir) {
  const source = new DatabaseSync(resolve(sourcePath), { readOnly: true })
  const destination = join(resolve(destinationDir), 'team.db')
  try {
    verifyTeamDatabase(source)
    mkdirSync(dirname(destination), { recursive: true })
    snapshot(source, destination)
  } finally {
    source.close()
  }
  const restored = new DatabaseSync(destination)
  try {
    inTeamTransaction(restored, () => {
      restored.exec('DELETE FROM sessions')
      if (restored.prepare("SELECT 1 FROM sqlite_schema WHERE name = 'team_invitations'").get()) {
        restored.exec('DELETE FROM team_invitations')
      }
      verifyTeamDatabase(restored)
    })
  } finally {
    restored.close()
  }
}

const [command, first, second] = process.argv.slice(2)
const root = fileURLToPath(new URL('../', import.meta.url))
try {
  const config = teamDeployment(root)
  if (command === 'bootstrap') {
    const invite = bootstrap(config, first, second)
    console.log(invite.url)
  } else if (command === 'backup' && first) {
    backup(config.dataDir, first)
    console.log('Backup written to ' + resolve(first))
  } else if (command === 'restore' && first && second) {
    restore(first, second)
    console.log('Restored Team database in ' + resolve(second))
  } else {
    throw new Error('Use bootstrap "Workspace name" admin@example.com, backup FILE, or restore FILE NEW_DATA_DIR')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
