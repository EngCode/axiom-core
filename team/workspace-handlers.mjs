/**======> Reference By Comment <======
 * ===> 01 - Workspace Access
 * ===> 02 - Workspace Requests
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

//=====> Workspace Requests <=====//

function projectFields({ name, description = '', targetDate = null }) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    throw new RequestError(400, 'Enter a project name of up to 100 characters')
  }
  if (typeof description !== 'string' || description.trim().length > 500) {
    throw new RequestError(400, 'Keep the project brief to 500 characters or fewer')
  }
  return [name.trim(), description.trim(), dateField(targetDate, 'Target date')]
}

export function insertProject(database, workspace, account, body, activity) {
  const fields = projectFields(body)
  const id = randomUUID()
  database.prepare('INSERT INTO projects (id, workspace_id, created_by, name, description, target_date) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, workspace, account.id, ...fields)
  activity.record(workspace, { projectId: id, subject: fields[0], changes: ['Project created'] }, account)
  return id
}

export function createWorkspaceHandler(database, { membershipFor, projectFor, requireWriter }, { tasksFor, tasksForWorkspace }, { activity, workflow, viewsFor }) {
  const projectsFor = database.prepare(`
    SELECT p.id, p.name, p.description, p.target_date AS targetDate, p.revision, a.name AS createdBy,
      COUNT(t.id) AS taskCount, COUNT(CASE WHEN t.status = 'done' THEN 1 END) AS doneCount
    FROM projects p JOIN accounts a ON a.id = p.created_by
    LEFT JOIN tasks t ON t.project_id = p.id
    WHERE p.workspace_id = ? GROUP BY p.id ORDER BY p.name, p.id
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
    if (collection === 'projects' && ((method === 'POST' && !target) || (method === 'PATCH' && target))) {
      requireWriter(workspace, account.id)
      const body = await readBody(request)
      requireWriter(workspace, account.id)
      if (method === 'POST') {
        const id = inTeamTransaction(database, () => insertProject(database, workspace, account, body, activity))
        return json(response, 201, projectsFor.all(workspace).find(project => project.id === id))
      }
      const fields = projectFields(body)
      const { revision } = body
      if (!projectFor.get(workspace, target)) throw new RequestError(404, 'Project not found')
      if (!Number.isSafeInteger(revision) || revision < 1) throw new RequestError(400, 'A project revision is required')
      inTeamTransaction(database, () => {
        const previous = projectsFor.all(workspace).find(project => project.id === target)
        const { changes } = database.prepare(`
          UPDATE projects SET name = ?, description = ?, target_date = ?, revision = revision + 1
          WHERE workspace_id = ? AND id = ? AND revision = ?
        `).run(...fields, workspace, target, revision)
        if (!changes) throw new RequestError(409, 'This project changed. Reload it before saving.')
        const updates = [
          previous.name !== fields[0] && `Renamed from “${previous.name}”`,
          previous.description !== fields[1] && 'Project brief updated',
          previous.targetDate !== fields[2] && (fields[2] ? `Target date set to ${fields[2]}` : 'Target date cleared'),
        ].filter(Boolean)
        activity.record(workspace, { projectId: target, subject: fields[0], changes: updates }, account)
      })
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
