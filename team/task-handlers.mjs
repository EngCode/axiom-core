/**======> Reference By Comment <======
 * ===> 01 - Task Queries and Mutations
 */

import { randomUUID } from 'node:crypto'
import { RequestError, dateField, json, readBody } from './http.mjs'

//=====> Task Queries and Mutations <=====//

export function createTaskHandlers(database, { membershipFor, projectFor, requireWriter }) {
  const taskProjection = `
    SELECT t.id, t.project_id AS projectId, t.title, t.status, t.assignee_id AS assigneeId,
      t.description, t.priority, t.due_date AS dueDate, a.name AS updatedBy, t.updated_at AS updatedAt, t.revision
    FROM tasks t JOIN accounts a ON a.id = t.updated_by
  `
  const tasksFor = database.prepare(taskProjection + ' WHERE t.project_id = ? ORDER BY t.updated_at DESC, t.id')
  const tasksForWorkspace = database.prepare(taskProjection + `
    JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = ? ORDER BY t.updated_at DESC, t.id
  `)
  const taskFor = database.prepare(taskProjection + ' WHERE t.project_id = ? AND t.id = ?')

  function taskFields(body, workspace, current) {
    const { title, status, assigneeId } = body
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 160) {
      throw new RequestError(400, 'Enter a task title of up to 160 characters')
    }
    if (!['todo', 'in_progress', 'done'].includes(status)) throw new RequestError(400, 'Invalid task status')
    if (assigneeId !== null && (typeof assigneeId !== 'string' || !membershipFor.get(workspace, assigneeId))) {
      throw new RequestError(400, 'Choose a current workspace member')
    }
    const {
      description = current?.description ?? '', priority = current?.priority ?? 'none', dueDate = current?.dueDate ?? null,
    } = body
    if (typeof description !== 'string' || description.length > 20_000) {
      throw new RequestError(400, 'Keep the task description to 20,000 characters or fewer')
    }
    if (!['urgent', 'high', 'medium', 'low', 'none'].includes(priority)) throw new RequestError(400, 'Invalid task priority')
    return [title.trim(), status, assigneeId, description, priority, dateField(dueDate, 'Due date')]
  }

  async function handle(request, response, pathname, account) {
    const method = request.method
    const taskRoute = /^\/api\/team\/workspaces\/([\w-]+)\/projects\/([\w-]+)\/tasks(?:\/([\w-]+))?$/.exec(pathname)
    if (!taskRoute) return false
    const [, workspace, project, task] = taskRoute
    requireWriter(workspace, account.id)
    if (!projectFor.get(workspace, project)) throw new RequestError(404, 'Project not found')
    if ((method === 'POST' && !task) || (method === 'PATCH' && task)) {
      const body = await readBody(request, 130_000)
      requireWriter(workspace, account.id)
      const fields = taskFields(body, workspace, task && taskFor.get(project, task))
      const timestamp = new Date().toISOString()
      if (method === 'POST') {
        const id = randomUUID()
        database.prepare(`
          INSERT INTO tasks (id, project_id, updated_by, updated_at, title, status, assignee_id, description, priority, due_date)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, project, account.id, timestamp, ...fields)
        json(response, 201, taskFor.get(project, id))
        return true
      }
      if (!Number.isSafeInteger(body.revision) || body.revision < 1) throw new RequestError(400, 'A task revision is required')
      const { changes } = database.prepare(`
        UPDATE tasks SET title = ?, status = ?, assignee_id = ?, description = ?, priority = ?, due_date = ?,
          updated_by = ?, updated_at = ?, revision = revision + 1
        WHERE project_id = ? AND id = ? AND revision = ?
      `).run(...fields, account.id, timestamp, project, task, body.revision)
      if (!changes) {
        if (!taskFor.get(project, task)) throw new RequestError(404, 'Task not found')
        throw new RequestError(409, 'This task changed. Reload it before saving.')
      }
      json(response, 200, taskFor.get(project, task))
      return true
    }
    throw new RequestError(404, 'Route not found')
  }

  return { tasksFor, tasksForWorkspace, handle }
}
