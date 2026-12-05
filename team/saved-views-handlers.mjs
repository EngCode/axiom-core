/**======> Reference By Comment <======
 * ===> 01 - Saved View Validation
 * ===> 02 - Saved View Requests
 */

import { randomUUID } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { RequestError, json, readBody } from './http.mjs'

//=====> Saved View Validation <=====//

const VIEWS = ['list', 'board', 'triage']
const SORTS = ['task-order', 'priority', 'due-date', 'title']
const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none']

function sanitizeFilters(filters) {
  return {
    status: typeof filters?.status === 'string' && filters.status ? filters.status : 'all',
    project: typeof filters?.project === 'string' && filters.project ? filters.project : 'all',
    query: typeof filters?.query === 'string' ? filters.query.slice(0, 200) : '',
    priority: PRIORITIES.includes(filters?.priority) ? filters.priority : 'all',
    view: VIEWS.includes(filters?.view) ? filters.view : 'list',
    sort: SORTS.includes(filters?.sort) ? filters.sort : 'task-order',
  }
}

function parseFilters(raw) {
  try {
    const value = JSON.parse(raw)
    return sanitizeFilters(value)
  } catch {
    return sanitizeFilters({})
  }
}

//=====> Saved View Requests <=====//

export function createSavedViewsHandler(database, { membershipFor, projectFor, requireWriter }) {
  const rowsFor = database.prepare(`
    SELECT v.id, v.name, a.name AS createdBy, v.filters, v.created_at AS createdAt
    FROM team_saved_views v JOIN accounts a ON a.id = v.created_by
    WHERE v.workspace_id = ? AND v.project_id IS ? ORDER BY v.name, v.id
  `)
  const get = database.prepare('SELECT id FROM team_saved_views WHERE workspace_id = ? AND id = ?')

  function viewsFor(workspace, projectId) {
    return rowsFor.all(workspace, projectId).map((row) => ({
      id: row.id,
      name: row.name,
      createdBy: row.createdBy,
      filters: parseFilters(row.filters),
      createdAt: row.createdAt,
    }))
  }

  function create(workspace, account, body) {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name || name.length > 60) throw new RequestError(400, 'Name the view (60 characters or fewer)')
    const projectId = typeof body.projectId === 'string' && body.projectId ? body.projectId : null
    if (projectId && !projectFor.get(workspace, projectId)) throw new RequestError(404, 'Project not found')
    const filters = sanitizeFilters(body.filters)
    const id = randomUUID()
    database.prepare('INSERT INTO team_saved_views (id, workspace_id, project_id, name, created_by, filters, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, workspace, projectId, name, account.id, JSON.stringify(filters), new Date().toISOString())
    return viewsFor(workspace, projectId).find((view) => view.id === id)
  }

  function remove(workspace, id) {
    if (!get.get(workspace, id)) throw new RequestError(404, 'Saved view not found')
    inTeamTransaction(database, () => {
      database.prepare('DELETE FROM team_saved_views WHERE workspace_id = ? AND id = ?').run(workspace, id)
    })
  }

  async function handle(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/views(?:\/([\w-]+))?$/.exec(pathname)
    if (!route) return false
    const [, workspace, id] = route
    const method = request.method
    if (!membershipFor.get(workspace, account.id)) throw new RequestError(403, 'You do not have workspace access')
    if (method === 'POST' && !id) {
      requireWriter(workspace, account.id)
      const body = await readBody(request, 8192)
      json(response, 201, create(workspace, account, body))
    } else if (method === 'DELETE' && id) {
      requireWriter(workspace, account.id)
      remove(workspace, id)
      json(response, 200, { deleted: true })
    } else throw new RequestError(404, 'Route not found')
    return true
  }

  return { handle, viewsFor }
}
