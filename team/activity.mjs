/**======> Reference By Comment <======
 * ===> 01 - Shared Activity
 */

import { randomUUID } from 'node:crypto'
import { RequestError, json } from './http.mjs'

//=====> Shared Activity <=====//

export function createActivity(database, { membershipFor, projectFor }) {
  const add = database.prepare(`
    INSERT INTO team_activity (id, workspace_id, project_id, other_project_id, task_id, subject, changes, actor, at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const projection = `
    SELECT id, project_id AS projectId, other_project_id AS otherProjectId, task_id AS taskId,
      subject, changes, actor, at FROM team_activity WHERE workspace_id = ?
  `
  const order = ' ORDER BY at DESC, rowid DESC LIMIT 100'
  const forProject = database.prepare(projection + ' AND (project_id = ? OR other_project_id = ?)' + order)
  const forTask = database.prepare(projection + ' AND task_id = ?' + order)

  function record(workspace, { projectId, otherProjectId = null, taskId = null, subject, changes }, account) {
    if (changes.length) add.run(randomUUID(), workspace, projectId, otherProjectId, taskId,
      subject, JSON.stringify(changes), account.name, new Date().toISOString())
  }

  function handle(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/(projects|tasks)\/([\w-]+)\/activity$/.exec(pathname)
    if (!route || request.method !== 'GET') return false
    const [, workspace, kind, id] = route
    if (!membershipFor.get(workspace, account.id)) throw new RequestError(403, 'You do not have workspace access')
    if (kind === 'projects' && !projectFor.get(workspace, id)) throw new RequestError(404, 'Project not found')
    const rows = kind === 'projects' ? forProject.all(workspace, id, id) : forTask.all(workspace, id)
    json(response, 200, rows.map(({ projectId, otherProjectId, changes, ...entry }) => ({
      ...entry, projectIds: otherProjectId ? [projectId, otherProjectId] : [projectId],
      changes: JSON.parse(changes), source: 'team',
    })))
    return true
  }

  return { handle, record }
}
