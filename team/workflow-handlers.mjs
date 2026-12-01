/**======> Reference By Comment <======
 * ===> 01 - Workspace Workflow
 */

import { randomUUID } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { RequestError, json, readBody } from './http.mjs'

//=====> Workspace Workflow <=====//

const ROLES = ['backlog', 'todo', 'in_progress', 'done']

export function createWorkflow(database, { membershipFor }, activity) {
  const list = database.prepare('SELECT id, label, role FROM team_workflow_statuses WHERE workspace_id = ? ORDER BY rowid')
  const get = database.prepare('SELECT id, label, role FROM team_workflow_statuses WHERE workspace_id = ? AND id = ?')
  const byLabel = database.prepare('SELECT id FROM team_workflow_statuses WHERE workspace_id = ? AND label = ?')
  const assignedTasks = database.prepare(`
    SELECT t.id AS taskId, t.project_id AS projectId, 'TEAM-' || t.task_number || ' · ' || t.title AS subject
    FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = ? AND t.workflow_status_id = ?
  `)
  const defaults = new Set(['backlog', 'todo', 'to do', 'in progress', 'done'])

  function requireAdmin(workspace, account) {
    if (membershipFor.get(workspace, account.id)?.role !== 'admin') {
      throw new RequestError(403, 'Only admins can manage workflow statuses')
    }
  }

  function recordColumnChange(workspace, id, message, account) {
    for (const task of assignedTasks.all(workspace, id)) {
      activity.record(workspace, { ...task, changes: [message] }, account)
    }
  }

  function save(workspace, id, body, account) {
    const current = id ? get.get(workspace, id) : null
    if (id && !current) throw new RequestError(404, 'Status not found')
    const label = typeof body.label === 'string' ? body.label.trim() : ''
    const role = current?.role ?? body.role
    if (!label || label.length > 40 || defaults.has(label.toLowerCase()) || !ROLES.includes(role)) {
      throw new RequestError(400, 'Choose a distinct label of up to 40 characters and a workflow role')
    }
    const duplicate = byLabel.get(workspace, label)
    if (duplicate && duplicate.id !== id) throw new RequestError(409, 'A status already uses that label')
    const statusId = id ?? randomUUID()
    if (current) {
      database.prepare('UPDATE team_workflow_statuses SET label = ? WHERE workspace_id = ? AND id = ?').run(label, workspace, id)
      if (label !== current.label) recordColumnChange(workspace, id, `Status renamed from ${current.label} to ${label}`, account)
    } else database.prepare('INSERT INTO team_workflow_statuses (id, workspace_id, label, role) VALUES (?, ?, ?, ?)').run(statusId, workspace, label, role)
    return get.get(workspace, statusId)
  }

  function remove(workspace, id, account) {
    inTeamTransaction(database, () => {
      const current = get.get(workspace, id)
      if (!current) throw new RequestError(404, 'Status not found')
      recordColumnChange(workspace, id, `Custom status ${current.label} removed`, account)
      database.prepare(`
        UPDATE tasks SET workflow_status_id = NULL, revision = revision + 1, updated_at = ?, updated_by = ?
        WHERE workflow_status_id = ? AND project_id IN (SELECT id FROM projects WHERE workspace_id = ?)
      `).run(new Date().toISOString(), account.id, id, workspace)
      database.prepare('DELETE FROM team_workflow_statuses WHERE workspace_id = ? AND id = ?').run(workspace, id)
    })
  }

  async function handle(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/workflow(?:\/([\w-]+))?$/.exec(pathname)
    if (!route) return false
    const [, workspace, id] = route
    const method = request.method
    requireAdmin(workspace, account)
    if (method === 'DELETE' && id) {
      remove(workspace, id, account)
      json(response, 200, { deleted: true })
    } else if ((method === 'POST' && !id) || (method === 'PATCH' && id)) {
      const body = await readBody(request, 4096)
      requireAdmin(workspace, account)
      json(response, id ? 200 : 201, inTeamTransaction(database, () => save(workspace, id, body, account)))
    } else throw new RequestError(404, 'Route not found')
    return true
  }

  return { get, list, handle }
}
