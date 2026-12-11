/**======> Reference By Comment <======
 * ===> 01 - Task Queries and Mutations
 */

import { randomUUID } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { RequestError, dateField, json, readBody } from './http.mjs'

//=====> Task Queries and Mutations <=====//

export function createTaskHandlers(database, { membershipFor, projectFor, requireWriter }, { activity, workflow }) {
  const taskProjection = `
    SELECT t.id, 'TEAM-' || t.task_number AS key, t.project_id AS projectId, t.title, t.status, t.workflow_status_id AS workflowStatusId, t.assignee_id AS assigneeId,
      t.description, t.priority, t.due_date AS dueDate, t.checklist, t.labels, t.parent_id AS parentId,
      COALESCE((SELECT json_group_array(blocker_id ORDER BY blocker_id) FROM team_task_blockers b WHERE b.task_id = t.id), '[]') AS blockedBy,
      a.name AS updatedBy, t.updated_at AS updatedAt, t.revision
    FROM tasks t JOIN accounts a ON a.id = t.updated_by
  `
  const tasksFor = database.prepare(taskProjection + ' WHERE t.project_id = ? ORDER BY t.updated_at DESC, t.id')
  const tasksForWorkspace = database.prepare(taskProjection + `
    JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = ? ORDER BY t.updated_at DESC, t.id
  `)
  const taskFor = database.prepare(taskProjection + ' WHERE t.project_id = ? AND t.id = ?')

  const taskInWorkspace = database.prepare(taskProjection + `
    JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = ? AND t.id = ?
  `)
  const nextNumber = database.prepare('UPDATE team_task_counter SET value = value + 1 WHERE id = 1 RETURNING value')
  const dependentTask = database.prepare('SELECT 1 FROM team_task_blockers WHERE blocker_id = ? LIMIT 1')
  const blockerReachesTask = database.prepare(`
    WITH RECURSIVE chain(id) AS (
      SELECT ? UNION SELECT blocker_id FROM team_task_blockers JOIN chain ON task_id = chain.id
    ) SELECT 1 FROM chain WHERE id = ?
  `)

  function present(task) {
    return task ? { ...task, checklist: JSON.parse(task.checklist), labels: JSON.parse(task.labels), blockedBy: JSON.parse(task.blockedBy ?? '[]') } : task
  }

  function labelsField(value) {
    if (!Array.isArray(value) || value.length > 20 ||
        value.some((label) => typeof label !== 'string' || !label.trim() || label.trim().length > 40)) {
      throw new RequestError(400, 'Use up to 20 labels of 40 characters or fewer each')
    }
    const labels = [...new Set(value.map((label) => label.trim()))]
    return JSON.stringify(labels)
  }

  function checklistField(value) {
    if (!Array.isArray(value) || value.length > 100 ||
        value.some((item) => !item || typeof item.id !== 'string' || !/^[\w-]{1,80}$/.test(item.id) ||
          typeof item.text !== 'string' || !item.text.trim() || item.text.length > 300 || typeof item.done !== 'boolean') ||
        new Set(value.map(({ id }) => id)).size !== value.length) {
      throw new RequestError(400, 'Use up to 100 checklist items with a unique ID and text')
    }
    return JSON.stringify(value.map(({ id, text, done }) => ({ id, text: text.trim(), done })))
  }

  function parentField(body, project, current) {
    const parentId = body.parentId !== undefined ? body.parentId : current?.parentId ?? null
    if (parentId === null) return null
    if (typeof parentId !== 'string' || !taskFor.get(project, parentId)) {
      throw new RequestError(400, 'Choose a parent task in this project')
    }
    const ancestors = database.prepare(`
      WITH RECURSIVE lineage(id, parent_id) AS (
        SELECT id, parent_id FROM tasks WHERE id = ?
        UNION SELECT tasks.id, tasks.parent_id FROM tasks JOIN lineage ON tasks.id = lineage.parent_id
      ) SELECT 1 FROM lineage WHERE id = ?
    `)
    if (current && ancestors.get(parentId, current.id)) throw new RequestError(400, 'A task cannot be its own ancestor')
    return parentId
  }

  function blockersField(body, project, taskId) {
    if (body.blockedBy === undefined) return null
    if (!Array.isArray(body.blockedBy) || body.blockedBy.length > 10 ||
        body.blockedBy.some((id) => typeof id !== 'string')) {
      throw new RequestError(400, 'Choose up to 10 blocking tasks')
    }
    const ids = [...new Set(body.blockedBy)]
    if (ids.includes(taskId)) throw new RequestError(400, 'A task cannot block itself')
    for (const id of ids) {
      if (!taskFor.get(project, id)) throw new RequestError(400, 'Choose a blocking task in this project')
      if (blockerReachesTask.get(id, taskId)) throw new RequestError(400, 'This dependency would create a cycle')
    }
    return ids
  }

  function replaceBlockers(taskId, blockers) {
    database.prepare('DELETE FROM team_task_blockers WHERE task_id = ?').run(taskId)
    const insert = database.prepare('INSERT INTO team_task_blockers (task_id, blocker_id) VALUES (?, ?)')
    for (const blocker of blockers) insert.run(taskId, blocker)
  }

  function taskFields(body, workspace, project, current) {
    const workflowId = body.workflowStatusId === undefined
      ? (body.status === current?.status ? current?.workflowStatusId ?? null : null)
      : body.workflowStatusId
    const definition = typeof workflowId === 'string' ? workflow.get.get(workspace, workflowId) : null
    if (workflowId !== null && (!definition || definition.role !== body.status)) {
      throw new RequestError(400, 'Choose a status in this workspace with the matching role')
    }
    const { title, status, assigneeId } = body
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 160) {
      throw new RequestError(400, 'Enter a task title of up to 160 characters')
    }
    if (!['backlog', 'todo', 'in_progress', 'done'].includes(status)) throw new RequestError(400, 'Invalid task status')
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
    return [title.trim(), status, assigneeId, description, priority, dateField(dueDate, 'Due date'), workflowId,
      body.checklist === undefined ? current?.checklist ?? '[]' : checklistField(body.checklist),
      body.labels === undefined ? current?.labels ?? '[]' : labelsField(body.labels),
      parentField(body, project, current)]
  }

  function requireCurrentTask(workspace, project, id, revision) {
    if (!Number.isSafeInteger(revision) || revision < 1) throw new RequestError(400, 'A task revision is required')
    const current = taskInWorkspace.get(workspace, id)
    if (!current) throw new RequestError(404, 'Task not found')
    if (current.projectId !== project || current.revision !== revision) {
      throw new RequestError(409, 'This task changed. Reload it before saving.')
    }
    return current
  }

  function recordTask(workspace, account, task, changes, otherProjectId = null) {
    activity.record(workspace, {
      projectId: task.projectId, otherProjectId, taskId: task.id,
      subject: `${task.key} · ${task.title}`, changes,
    }, account)
  }

  function describeUpdate(workspace, before, after) {
    const changes = []
    if (before.projectId !== after.projectId) changes.push('Task moved between projects')
    if (before.status !== after.status || before.workflowStatusId !== after.workflowStatusId) {
      const labels = { backlog: 'Backlog', todo: 'Todo', in_progress: 'In progress', done: 'Done' }
      const label = (task) => (task.workflowStatusId && workflow.get.get(workspace, task.workflowStatusId)?.label) || labels[task.status]
      changes.push(`Status changed from ${label(before)} to ${label(after)}`)
    }
    if (before.title !== after.title) changes.push(`Title changed from “${before.title}”`)
    if (before.description !== after.description) changes.push('Description updated')
    if (before.priority !== after.priority) changes.push(`Priority changed to ${after.priority}`)
    if (before.dueDate !== after.dueDate) changes.push(after.dueDate ? `Due date set to ${after.dueDate}` : 'Due date cleared')
    if (before.checklist !== after.checklist) changes.push('Checklist updated')
    if (before.labels !== after.labels) changes.push('Labels updated')
    if (before.parentId !== after.parentId) changes.push(after.parentId ? 'Parent task changed' : 'Parent task cleared')
    if (before.blockedBy !== after.blockedBy) changes.push('Blocking tasks updated')
    if (before.assigneeId !== after.assigneeId) changes.push(after.assigneeId ? 'Assignee changed' : 'Assignee cleared')
    return changes
  }

  function createTask(workspace, project, account, body) {
    const fields = taskFields(body, workspace, project)
    const id = randomUUID()
    database.prepare(`
      INSERT INTO tasks (id, project_id, updated_by, updated_at, task_number,
        title, status, assignee_id, description, priority, due_date, workflow_status_id, checklist, labels, parent_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, project, account.id, new Date().toISOString(), nextNumber.get().value, ...fields)
    const blockers = blockersField(body, project, id)
    if (blockers) replaceBlockers(id, blockers)
    const task = taskFor.get(project, id)
    recordTask(workspace, account, task, ['Task created'])
    return present(task)
  }

  function updateTask(workspace, project, task, account, body) {
    return inTeamTransaction(database, () => {
      const current = requireCurrentTask(workspace, project, task, body.revision)
      const destination = body.projectId === undefined ? project : body.projectId
      if (typeof destination !== 'string' || !projectFor.get(workspace, destination)) {
        throw new RequestError(404, 'Destination project not found')
      }
      const moved = destination !== project
      if (moved && database.prepare('SELECT 1 FROM tasks WHERE parent_id = ? LIMIT 1').get(task)) {
        throw new RequestError(409, 'Unlink this task’s subtasks before moving it to another project')
      }
      if (moved && (JSON.parse(current.blockedBy).length || dependentTask.get(task))) {
        throw new RequestError(409, 'Clear this task’s dependency links before moving it to another project')
      }
      const fields = taskFields(body, workspace, destination, current)
      const blockers = blockersField(body, destination, task)
      database.prepare(`
        UPDATE tasks SET title = ?, status = ?, assignee_id = ?, description = ?, priority = ?, due_date = ?, workflow_status_id = ?, checklist = ?, labels = ?, parent_id = ?,
          updated_by = ?, updated_at = ?, project_id = ?, revision = revision + 1
        WHERE project_id = ? AND id = ? AND revision = ?
      `).run(...fields, account.id, new Date().toISOString(), destination, project, task, body.revision)
      if (blockers) replaceBlockers(task, blockers)
      if (moved) detachMilestones(task)
      const updated = taskFor.get(destination, task)
      recordTask(workspace, account, updated, describeUpdate(workspace, current, updated),
        destination === project ? null : project)
      return present(updated)
    })
  }

  function detachMilestones(task) {
    database.prepare(`
      UPDATE team_milestones SET revision = revision + 1
      WHERE id IN (SELECT milestone_id FROM team_milestone_tasks WHERE task_id = ?)
    `).run(task)
    database.prepare('DELETE FROM team_milestone_tasks WHERE task_id = ?').run(task)
  }

  function deleteTask(workspace, project, task, revision, account) {
    inTeamTransaction(database, () => {
      const current = requireCurrentTask(workspace, project, task, revision)
      //===> Keep Shared Writing and Invalidate Stale Linked Drafts <===//
      database.prepare(`
        UPDATE writing_entries SET task_id = NULL, updated_at = ?, revision = revision + 1
        WHERE workspace_id = ? AND task_id = ?
      `).run(new Date().toISOString(), workspace, task)
      //===> Invalidate Subtask and Dependency Drafts Before Unlinking <===//
      database.prepare(`
        UPDATE tasks SET parent_id = CASE WHEN parent_id = ? THEN NULL ELSE parent_id END,
          revision = revision + 1, updated_at = ?, updated_by = ?
        WHERE parent_id = ? OR id IN (SELECT task_id FROM team_task_blockers WHERE blocker_id = ?)
      `).run(task, new Date().toISOString(), account.id, task, task)
      detachMilestones(task)
      recordTask(workspace, account, current, ['Task deleted'])
      database.prepare('DELETE FROM tasks WHERE project_id = ? AND id = ? AND revision = ?').run(project, task, revision)
    })
  }

  async function handle(request, response, pathname, account) {
    const method = request.method
    const stableRoute = /^\/api\/team\/workspaces\/([\w-]+)\/tasks\/([\w-]+)$/.exec(pathname)
    if (method === 'GET' && stableRoute) {
      const [, workspace, task] = stableRoute
      if (!membershipFor.get(workspace, account.id)) throw new RequestError(403, 'You do not have workspace access')
      const current = taskInWorkspace.get(workspace, task)
      if (!current) throw new RequestError(404, 'Task not found')
      json(response, 200, present(current))
      return true
    }

    const taskRoute = /^\/api\/team\/workspaces\/([\w-]+)\/projects\/([\w-]+)\/tasks(?:\/([\w-]+))?$/.exec(pathname)
    if (!taskRoute) return false
    const [, workspace, project, task] = taskRoute
    requireWriter(workspace, account.id)
    if (!((method === 'POST' && !task) || (task && ['PATCH', 'DELETE'].includes(method)))) {
      throw new RequestError(404, 'Route not found')
    }
    const body = await readBody(request, method === 'DELETE' ? 4096 : 260_000)
    requireWriter(workspace, account.id)
    if (!projectFor.get(workspace, project)) throw new RequestError(404, 'Project not found')
    if (method === 'POST') json(response, 201, inTeamTransaction(database, () => createTask(workspace, project, account, body)))
    if (method === 'PATCH') json(response, 200, updateTask(workspace, project, task, account, body))
    if (method === 'DELETE') {
      deleteTask(workspace, project, task, body.revision, account)
      json(response, 200, { deleted: true })
    }
    return true
  }

  return {
    createTask,
    tasksFor: (project) => tasksFor.all(project).map(present),
    tasksForWorkspace: (workspace) => tasksForWorkspace.all(workspace).map(present),
    handle,
  }
}
