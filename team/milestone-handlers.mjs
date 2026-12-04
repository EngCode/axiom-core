/**======> Reference By Comment <======
 * ===> 01 - Project Milestone Requests
 */

import { randomUUID } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { RequestError, dateField, json, readBody } from './http.mjs'

//=====> Project Milestone Requests <=====//

export function createMilestoneHandler(database, { membershipFor, projectFor, requireWriter }, activity) {
  const projection = 'SELECT id, title, due_date AS dueDate, status, revision FROM team_milestones WHERE project_id = ?'
  const list = database.prepare(projection + ' ORDER BY due_date IS NULL, due_date, rowid')
  const get = database.prepare(projection + ' AND id = ?')
  const links = database.prepare('SELECT task_id AS id FROM team_milestone_tasks WHERE milestone_id = ? ORDER BY rowid')
  const taskFor = database.prepare('SELECT 1 FROM tasks WHERE project_id = ? AND id = ?')
  const present = (milestone) => ({ ...milestone, taskIds: links.all(milestone.id).map(({ id }) => id) })

  function save(workspace, project, id, body, account) {
    const current = id ? get.get(project, id) : null
    if (id && !current) throw new RequestError(404, 'Milestone not found')
    if (current && current.revision !== body.revision) throw new RequestError(409, 'This milestone changed. Reload it before saving.')
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const status = body.status ?? 'open'
    const taskIds = body.taskIds ?? []
    if (!title || title.length > 160 || !['open', 'done'].includes(status) || !Array.isArray(taskIds) ||
      taskIds.length > 500 || taskIds.some((taskId) => typeof taskId !== 'string' || !taskFor.get(project, taskId))) {
      throw new RequestError(400, 'Enter a milestone title and link tasks from this project')
    }
    const dueDate = dateField(body.dueDate ?? null, 'Due date')
    const target = id ?? randomUUID()
    if (current) {
      database.prepare('UPDATE team_milestones SET title = ?, due_date = ?, status = ?, revision = revision + 1 WHERE project_id = ? AND id = ?')
        .run(title, dueDate, status, project, target)
      database.prepare('DELETE FROM team_milestone_tasks WHERE milestone_id = ?').run(target)
    } else {
      database.prepare('INSERT INTO team_milestones (id, project_id, title, due_date, status) VALUES (?, ?, ?, ?, ?)')
        .run(target, project, title, dueDate, status)
    }
    const link = database.prepare('INSERT INTO team_milestone_tasks (milestone_id, task_id) VALUES (?, ?)')
    for (const taskId of new Set(taskIds)) link.run(target, taskId)
    const change = !current ? 'Milestone created' : current.status === status ? 'Milestone updated'
      : status === 'done' ? 'Milestone completed' : 'Milestone reopened'
    activity.record(workspace, { projectId: project, subject: title, changes: [change] }, account)
    return present(get.get(project, target))
  }

  function remove(workspace, project, id, revision, account) {
    const current = get.get(project, id)
    if (!current) throw new RequestError(404, 'Milestone not found')
    if (current.revision !== revision) throw new RequestError(409, 'This milestone changed. Reload it before deleting.')
    database.prepare('DELETE FROM team_milestones WHERE project_id = ? AND id = ?').run(project, id)
    activity.record(workspace, { projectId: project, subject: current.title, changes: ['Milestone deleted'] }, account)
    return { deleted: true }
  }

  async function handleMilestone(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/projects\/([\w-]+)\/milestones(?:\/([\w-]+))?$/.exec(pathname)
    if (!route) return false
    const [, workspace, project, id] = route
    const method = request.method
    if (!membershipFor.get(workspace, account.id)) throw new RequestError(403, 'You do not have workspace access')
    if (!projectFor.get(workspace, project)) throw new RequestError(404, 'Project not found')
    if (method === 'GET' && !id) {
      json(response, 200, list.all(project).map(present))
      return true
    }
    if (!(method === 'POST' && !id) && !(id && ['PATCH', 'DELETE'].includes(method))) throw new RequestError(404, 'Route not found')
    requireWriter(workspace, account.id)
    const body = await readBody(request, 40_000)
    requireWriter(workspace, account.id)
    const result = inTeamTransaction(database, () => method === 'DELETE'
      ? remove(workspace, project, id, body.revision, account)
      : save(workspace, project, id, body, account))
    json(response, method === 'POST' ? 201 : 200, result)
    return true
  }

  return { handleMilestone, createMilestone: (workspace, project, body, account) => save(workspace, project, null, body, account) }
}
