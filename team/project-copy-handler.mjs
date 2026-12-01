/**======> Reference By Comment <======
 * ===> 01 - Copy a Project and Explicitly Selected Tasks
 */

import { inTeamTransaction } from './db.mjs'
import { RequestError, json, readBody } from './http.mjs'
import { insertProject } from './workspace-handlers.mjs'

//=====> Copy a Project and Explicitly Selected Tasks <=====//

const MAX_TASKS = 200

function taskTree(tasks) {
  if (!Array.isArray(tasks) || tasks.length > MAX_TASKS) throw new RequestError(400, 'Select up to 200 tasks')
  const byRef = new Map()
  const children = new Map()
  for (const task of tasks) {
    if (!task || !Number.isSafeInteger(task.ref) || task.ref < 1 || byRef.has(task.ref)) {
      throw new RequestError(400, 'Copy tasks must have distinct references')
    }
    byRef.set(task.ref, task)
    const siblings = children.get(task.parentRef) ?? []
    siblings.push(task)
    children.set(task.parentRef, siblings)
  }
  for (const parent of children.keys()) {
    if (parent !== null && !byRef.has(parent)) throw new RequestError(400, 'Select the parent task or clear its relationship')
  }
  return children
}

export function createProjectCopyHandler(database, { requireWriter }, { createTask }, activity) {
  const existing = database.prepare(`
    SELECT project_id AS projectId, task_count AS taskCount FROM team_project_copies
    WHERE workspace_id = ? AND account_id = ? AND operation_id = ?
  `)
  const record = database.prepare(`
    INSERT INTO team_project_copies (workspace_id, account_id, operation_id, project_id, task_count)
    VALUES (?, ?, ?, ?, ?)
  `)

  function copy(workspace, account, body) {
    const { operationId, project, tasks } = body
    if (typeof operationId !== 'string' || !/^[\w-]{1,80}$/.test(operationId) ||
        !project || typeof project !== 'object' || Array.isArray(project)) {
      throw new RequestError(400, 'Enter a project to copy')
    }
    return inTeamTransaction(database, () => {
      const retry = existing.get(workspace, account.id, operationId)
      if (retry) return { status: 200, result: retry }
      const children = taskTree(tasks)
      const projectId = insertProject(database, workspace, account, project, activity)
      let taskCount = 0
      function copyChildren(ref, parentId) {
        for (const task of children.get(ref) ?? []) {
          const created = createTask(workspace, projectId, account, {
            title: task.title, description: task.description, assigneeId: null,
            status: task.status, priority: task.priority, dueDate: task.dueDate,
            checklist: task.checklist, parentId,
          })
          taskCount += 1
          copyChildren(task.ref, created.id)
        }
      }
      copyChildren(null, null)
      if (taskCount !== tasks.length) throw new RequestError(400, 'The selected tasks contain a circular parent relationship')
      record.run(workspace, account.id, operationId, projectId, taskCount)
      activity.record(workspace, { projectId, subject: project.name.trim(), changes: ['Copied from a Personal project'] }, account)
      return { status: 201, result: { projectId, taskCount } }
    })
  }

  return async function handleCopy(request, response, pathname, account) {
    const match = /^\/api\/team\/workspaces\/([\w-]+)\/project-copies$/.exec(pathname)
    if (request.method !== 'POST' || !match) return false
    const [, workspace] = match
    requireWriter(workspace, account.id)
    const body = await readBody(request, 4 * 1024 * 1024)
    requireWriter(workspace, account.id)
    const { status, result } = copy(workspace, account, body)
    json(response, status, result)
    return true
  }
}
