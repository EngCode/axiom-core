/**======> Reference By Comment <======
 * ===> 01 - Workspace Access
 * ===> 02 - Project Lifecycle
 * ===> 03 - Workspace Requests
 */

import { randomUUID } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { RequestError, dateField, json, readBody } from './http.mjs'

//=====> Workspace Access <=====//

export function createWorkspaceAccess(database) {
  const membershipFor = database.prepare('SELECT role FROM memberships WHERE workspace_id = ? AND account_id = ?')
  const projectFor = database.prepare('SELECT id FROM projects WHERE workspace_id = ? AND id = ?')

  function requireWriter(workspace, accountId) {
    const access = membershipFor.get(workspace, accountId)
    if (!access || access.role === 'viewer') throw new RequestError(403, 'You do not have write access')
  }

  return { membershipFor, projectFor, requireWriter }
}

//=====> Project Lifecycle <=====//

function projectFields({ name, description = '', targetDate = null, color = 'violet', status = 'active' }) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    throw new RequestError(400, 'Enter a project name of up to 100 characters')
  }
  if (typeof description !== 'string' || description.trim().length > 500) {
    throw new RequestError(400, 'Keep the project brief to 500 characters or fewer')
  }
  if (!['violet', 'blue', 'emerald', 'amber', 'rose', 'cyan'].includes(color)) throw new RequestError(400, 'Choose a project colour')
  if (!['active', 'paused', 'done'].includes(status)) throw new RequestError(400, 'Choose a project status')
  return [name.trim(), description.trim(), dateField(targetDate, 'Target date'), color, status]
}

export function insertProject(database, workspace, account, body, activity) {
  const fields = projectFields(body)
  const id = randomUUID()
  database.prepare(`
    INSERT INTO projects (id, workspace_id, created_by, name, description, target_date, color, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM projects WHERE workspace_id = ?))
  `).run(id, workspace, account.id, ...fields, workspace)
  activity.record(workspace, { projectId: id, subject: fields[0], changes: ['Project created'] }, account)
  return id
}

function reorderProject(database, workspace, projects, project, beforeId) {
  const active = projects.filter(({ status }) => status !== 'done')
  if (project.status === 'done' || beforeId === project.id || (beforeId !== null && !active.some(({ id }) => id === beforeId))) {
    throw new RequestError(400, 'Choose another current project in this workspace')
  }
  const ordered = active.filter(({ id }) => id !== project.id)
  const index = beforeId === null ? ordered.length : ordered.findIndex(({ id }) => id === beforeId)
  ordered.splice(index, 0, project)
  if (active.every(({ id }, position) => id === ordered[position].id)) return false
  const saveOrder = database.prepare('UPDATE projects SET sort_order = ? WHERE workspace_id = ? AND id = ?')
  let activeIndex = 0
  projects.forEach((entry, position) => {
    const id = entry.status === 'done' ? entry.id : ordered[activeIndex++].id
    saveOrder.run(position, workspace, id)
  })
  return true
}

function updateProject(database, workspace, projects, previous, body) {
  const [name, description, targetDate, color, status] = projectFields({ ...previous, ...body })
  if (body.beforeId !== undefined && status !== previous.status) throw new RequestError(400, 'Change status and order separately')
  const reordered = body.beforeId !== undefined && reorderProject(database, workspace, projects, previous, body.beforeId)
  database.prepare(`
    UPDATE projects SET name = ?, description = ?, target_date = ?, color = ?, status = ?, revision = revision + 1
    WHERE workspace_id = ? AND id = ?
  `).run(name, description, targetDate, color, status, workspace, previous.id)
  return [
    previous.name !== name && `Renamed from “${previous.name}”`,
    previous.description !== description && 'Project brief updated',
    previous.targetDate !== targetDate && (targetDate ? `Target date set to ${targetDate}` : 'Target date cleared'),
    previous.color !== color && 'Project colour updated',
    previous.status !== status && (status === 'done' ? 'Project archived' : status === 'paused' ? 'Project paused' :
      previous.status === 'done' ? 'Project restored' : 'Project resumed'),
    reordered && 'Project reordered',
  ].filter(Boolean)
}

function deleteProject(database, workspace, project) {
  const { id, status } = project
  if (status !== 'done') throw new RequestError(409, 'Archive this project before permanently deleting it')
  //===> Keep Shared Writing Before Removing Project Records <===//
  database.prepare(`
    UPDATE writing_entries SET project_id = CASE WHEN project_id = ? THEN NULL ELSE project_id END,
      task_id = CASE WHEN task_id IN (SELECT id FROM tasks WHERE project_id = ?) THEN NULL ELSE task_id END,
      revision = revision + 1, updated_at = ?
    WHERE workspace_id = ? AND (project_id = ? OR task_id IN (SELECT id FROM tasks WHERE project_id = ?))
  `).run(id, id, new Date().toISOString(), workspace, id, id)
  database.prepare('DELETE FROM team_saved_views WHERE workspace_id = ? AND project_id = ?').run(workspace, id)
  database.prepare('DELETE FROM team_milestones WHERE project_id = ?').run(id)
  database.prepare('DELETE FROM tasks WHERE project_id = ?').run(id)
  database.prepare('DELETE FROM projects WHERE workspace_id = ? AND id = ?').run(workspace, id)
  return ['Project deleted']
}

//=====> Workspace Requests <=====//

export function createWorkspaceHandler(database, { membershipFor, projectFor, requireWriter }, { tasksFor, tasksForWorkspace }, { activity, workflow, viewsFor }) {
  const projectsFor = database.prepare(`
    SELECT p.id, p.name, p.description, p.target_date AS targetDate, p.color, p.status, p.revision, a.name AS createdBy,
      COUNT(t.id) AS taskCount, COUNT(CASE WHEN t.status = 'done' THEN 1 END) AS doneCount
    FROM projects p JOIN accounts a ON a.id = p.created_by
    LEFT JOIN tasks t ON t.project_id = p.id
    WHERE p.workspace_id = ? GROUP BY p.id ORDER BY p.sort_order, p.name, p.id
  `)
  const membersFor = database.prepare(`
    SELECT a.id, a.name, a.email, m.role FROM memberships m
    JOIN accounts a ON a.id = m.account_id WHERE m.workspace_id = ? ORDER BY a.name
  `)

  const calendarMilestones = database.prepare(`
    SELECT m.id, m.project_id AS projectId, m.title, m.due_date AS dueDate, m.status
    FROM team_milestones m JOIN projects p ON p.id = m.project_id
    WHERE p.workspace_id = ? AND m.due_date IS NOT NULL
    ORDER BY m.due_date, m.id
  `)

  return async function handleWorkspace(request, response, pathname, searchParams, account) {
    const method = request.method
    const route = /^\/api\/team\/workspaces\/([\w-]+)(?:\/(projects|members)(?:\/([\w-]+))?)?$/.exec(pathname)
    if (!route) throw new RequestError(404, 'Route not found')
    const [, workspace, collection, target] = route
    const access = membershipFor.get(workspace, account.id)
    if (!access) throw new RequestError(403, 'You do not have workspace access')
    if (method === 'GET' && !collection) {
      const requestedProject = searchParams.get('project')
      const project = requestedProject && projectFor.get(workspace, requestedProject) ? requestedProject : null
      const members = membersFor.all(workspace)
      return json(response, 200, {
        role: access.role,
        workflowStatuses: workflow.list.all(workspace),
        projects: projectsFor.all(workspace),
        taskProjectId: project,
        taskScope: project ? 'project' : searchParams.get('view') === 'tasks' ? 'workspace' : null,
        tasks: project ? tasksFor(project) : searchParams.get('view') === 'tasks' ? tasksForWorkspace(workspace) : [],
        people: members.map(({ id, name }) => ({ id, name })),
        members: access.role === 'admin' ? members : [],
        savedViews: viewsFor(workspace, project),
        ...(searchParams.get('include') === 'milestones' ? { calendarMilestones: calendarMilestones.all(workspace) } : {}),
      })
    }
    if (collection === 'projects' && ((method === 'POST' && !target) || (target && ['PATCH', 'DELETE'].includes(method)))) {
      requireWriter(workspace, account.id)
      const body = await readBody(request)
      requireWriter(workspace, account.id)
      if (method === 'POST') {
        const id = inTeamTransaction(database, () => insertProject(database, workspace, account, body, activity))
        return json(response, 201, projectsFor.all(workspace).find(project => project.id === id))
      }
      const { revision } = body
      if (!Number.isSafeInteger(revision) || revision < 1) throw new RequestError(400, 'A project revision is required')
      if (method === 'DELETE' && membershipFor.get(workspace, account.id)?.role !== 'admin') {
        throw new RequestError(403, 'Only admins can permanently delete projects')
      }
      inTeamTransaction(database, () => {
        const projects = projectsFor.all(workspace)
        const previous = projects.find(project => project.id === target)
        if (!previous) throw new RequestError(404, 'Project not found')
        if (previous.revision !== revision) throw new RequestError(409, 'This project changed. Reload it before saving.')
        const changes = method === 'DELETE' ? deleteProject(database, workspace, previous)
          : updateProject(database, workspace, projects, previous, body)
        const subject = method === 'PATCH' && typeof body.name === 'string' ? body.name.trim() : previous.name
        activity.record(workspace, { projectId: target, subject, changes }, account)
      })
      if (method === 'DELETE') return json(response, 200, { deleted: true })
      return json(response, 200, projectsFor.all(workspace).find(project => project.id === target))
    }
    if (collection === 'members' && target && (method === 'PATCH' || method === 'DELETE')) {
      if (access.role !== 'admin') throw new RequestError(403, 'Only admins can manage members')
      if (target === account.id) throw new RequestError(400, 'You cannot change your own access')
      if (method === 'PATCH') {
        const { role } = await readBody(request)
        if (membershipFor.get(workspace, account.id)?.role !== 'admin') throw new RequestError(403, 'Only admins can manage members')
        if (!['admin', 'member', 'viewer'].includes(role)) throw new RequestError(400, 'Invalid workspace role')
        const { changes } = database.prepare('UPDATE memberships SET role = ? WHERE workspace_id = ? AND account_id = ?')
          .run(role, workspace, target)
        if (!changes) throw new RequestError(404, 'Workspace member not found')
      } else {
        database.exec('BEGIN IMMEDIATE')
        try {
          const { changes } = database.prepare('DELETE FROM memberships WHERE workspace_id = ? AND account_id = ?')
            .run(workspace, target)
          if (!changes) throw new RequestError(404, 'Workspace member not found')
          database.prepare(`
            UPDATE tasks SET assignee_id = NULL, revision = revision + 1, updated_at = ?, updated_by = ?
            WHERE assignee_id = ? AND project_id IN (SELECT id FROM projects WHERE workspace_id = ?)
          `).run(new Date().toISOString(), account.id, target, workspace)
          database.exec('COMMIT')
        } catch (error) {
          database.exec('ROLLBACK')
          throw error
        }
      }
      return json(response, 200, { changed: true })
    }
    throw new RequestError(404, 'Route not found')
  }
}
