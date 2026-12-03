/**======> Reference By Comment <======
 * ===> 01 - Copy a Project and Explicitly Selected Tasks
 */

import { inTeamTransaction } from './db.mjs'
import { RequestError, json, readBody } from './http.mjs'
import { insertProject } from './workspace-handlers.mjs'

//=====> Copy a Project and Explicitly Selected Tasks <=====//

const MAX_TASKS = 200
const MAX_RECORDS = 200

function tree(rows) {
  if (!Array.isArray(rows) || rows.length > MAX_TASKS) throw new RequestError(400, 'Select up to 200 records per group')
  const byRef = new Map()
  const children = new Map()
  for (const task of rows) {
    if (!task || !Number.isSafeInteger(task.ref) || task.ref < 1 || byRef.has(task.ref)) {
      throw new RequestError(400, 'Copied records must have distinct references')
    }
    byRef.set(task.ref, task)
    const siblings = children.get(task.parentRef) ?? []
    siblings.push(task)
    children.set(task.parentRef, siblings)
  }
  for (const parent of children.keys()) {
    if (parent !== null && !byRef.has(parent)) throw new RequestError(400, 'Select the parent record or clear its relationship')
  }
  return children
}

function copyTree(rows, write) {
  const children = tree(rows)
  const copied = new Map()
  function visit(ref, parentId) {
    for (const row of children.get(ref) ?? []) {
      const id = write(row, parentId)
      copied.set(row.ref, id)
      visit(row.ref, id)
    }
  }
  visit(null, null)
  if (copied.size !== rows.length) throw new RequestError(400, 'The selected records contain a circular parent relationship')
  return copied
}

function list(value) {
  if (!Array.isArray(value) || value.length > MAX_RECORDS ||
      value.some((entry) => !entry || typeof entry !== 'object' || Array.isArray(entry))) {
    throw new RequestError(400, 'Choose up to 200 records of each type')
  }
  return value
}

function resolveRef(ids, ref) {
  if (ref === null) return null
  const id = ids.get(ref)
  if (!id) throw new RequestError(400, 'One of the referenced records is outside this copy')
  return id
}

export function createProjectCopyHandler(database, { requireWriter }, { createTask, createMilestone, createEntry, addAttachment }, activity) {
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
      const projectId = insertProject(database, workspace, account, project, activity)
      const refs = copyTree(tasks, (task, parentId) => createTask(workspace, projectId, account, {
        title: task.title, description: task.description, assigneeId: null, status: task.status,
        priority: task.priority, dueDate: task.dueDate, checklist: task.checklist, parentId,
      }).id)
      const taskCount = refs.size
      for (const kind of ['notes', 'documents']) {
        copyTree(list(body[kind] ?? []), (entry, parentId) => createEntry(workspace, kind, {
          title: entry.title, content: entry.content, tags: entry.tags,
          pinned: entry.pinned, folderId: null, projectId, parentId,
          taskId: resolveRef(refs, entry.taskRef),
        }).id)
      }
      for (const milestone of list(body.milestones ?? [])) {
        if (!Array.isArray(milestone.taskRefs) || milestone.taskRefs.length > MAX_TASKS ||
            milestone.taskRefs.some((ref) => !refs.has(ref))) throw new RequestError(400, 'Choose milestone tasks from this copy')
        createMilestone(workspace, projectId, {
          title: milestone.title, dueDate: milestone.dueDate, status: milestone.status,
          taskIds: milestone.taskRefs.map((ref) => refs.get(ref)),
        }, account)
      }
      let totalBytes = 0
      for (const attachment of list(body.attachments ?? [])) {
        if (typeof attachment.data !== 'string' || !refs.has(attachment.taskRef)) {
          throw new RequestError(400, 'Choose an attachment from a selected task')
        }
        totalBytes += Buffer.byteLength(attachment.data, 'base64')
        if (totalBytes > 8 * 1024 * 1024) throw new RequestError(400, 'Choose up to 8 MiB of attachments per copy')
        addAttachment(refs.get(attachment.taskRef), attachment)
      }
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
    const body = await readBody(request, 16 * 1024 * 1024)
    requireWriter(workspace, account.id)
    const { status, result } = copy(workspace, account, body)
    json(response, status, result)
    return true
  }
}
