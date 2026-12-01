/**======> Reference By Comment <======
 * ===> 01 - Shared Task Details
 */

import { randomUUID } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { RequestError, json, readBody } from './http.mjs'

//=====> Shared Task Details <=====//

const ATTACHMENT_LIMIT = 8 * 1024 * 1024

export function createTaskDetailsHandler(database, { membershipFor, requireWriter }, activity) {
  const taskFor = database.prepare(`
    SELECT t.project_id AS projectId, t.title, 'TEAM-' || t.task_number AS key
    FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = ? AND t.id = ?
  `)
  const comments = database.prepare(`
    SELECT c.id, c.body, a.name AS author, c.at FROM team_task_comments c
    JOIN accounts a ON a.id = c.account_id WHERE c.task_id = ? ORDER BY c.at DESC, c.rowid DESC LIMIT 100
  `)
  const attachments = database.prepare(`
    SELECT id, name, length(contents) AS size, at FROM team_task_attachments WHERE task_id = ? ORDER BY at DESC, rowid DESC
  `)
  const links = database.prepare('SELECT id, kind, title FROM writing_entries WHERE workspace_id = ? AND task_id = ? ORDER BY title')
  const attachmentFor = database.prepare('SELECT contents FROM team_task_attachments WHERE task_id = ? AND id = ?')
  const countFiles = database.prepare('SELECT COUNT(*) AS total FROM team_task_attachments WHERE task_id = ?')

  function record(workspace, id, task, change, account) {
    activity.record(workspace, {
      projectId: task.projectId, taskId: id, subject: task.key + ' · ' + task.title, changes: [change],
    }, account)
  }

  function addComment(id, body, account) {
    const value = typeof body.text === 'string' ? body.text.trim() : ''
    if (!value || value.length > 4000) throw new RequestError(400, 'Enter a comment of up to 4,000 characters')
    database.prepare('INSERT INTO team_task_comments (id, task_id, account_id, body, at) VALUES (?, ?, ?, ?, ?)')
      .run(randomUUID(), id, account.id, value, new Date().toISOString())
  }

  function addAttachment(id, body) {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const data = body.data
    if (!name || name.length > 200 || /[<>:"/\\|?*\x00-\x1f]/.test(name) || ['.', '..'].includes(name) ||
        typeof data !== 'string' || !data || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      throw new RequestError(400, 'Choose a valid attachment file')
    }
    const contents = Buffer.from(data, 'base64')
    if (!contents.length || contents.length > ATTACHMENT_LIMIT) throw new RequestError(400, 'Choose a file of up to 8 MiB')
    if (countFiles.get(id).total >= 20) throw new RequestError(409, 'A task can have up to 20 attachments')
    database.prepare('INSERT INTO team_task_attachments (id, task_id, name, contents, at) VALUES (?, ?, ?, ?, ?)')
      .run(randomUUID(), id, name, contents, new Date().toISOString())
  }

  async function handleDetails(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/tasks\/([\w-]+)\/(details|comments|attachments)(?:\/([\w-]+))?$/.exec(pathname)
    if (!route) return false
    const [, workspace, id, collection, target] = route
    const method = request.method
    if (!membershipFor.get(workspace, account.id)) throw new RequestError(403, 'You do not have workspace access')
    if (!taskFor.get(workspace, id)) throw new RequestError(404, 'Task not found')
    if (method === 'GET' && collection === 'details' && !target) {
      json(response, 200, { comments: comments.all(id), attachments: attachments.all(id), links: links.all(workspace, id) })
      return true
    }
    if (method === 'GET' && collection === 'attachments' && target) {
      const file = attachmentFor.get(id, target)
      if (!file) throw new RequestError(404, 'Attachment not found')
      response.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment', 'Cache-Control': 'no-store' })
      response.end(file.contents)
      return true
    }

    const adding = method === 'POST' && !target && ['comments', 'attachments'].includes(collection)
    const removing = method === 'DELETE' && collection === 'attachments' && target
    if (!adding && !removing) throw new RequestError(404, 'Route not found')
    requireWriter(workspace, account.id)
    const body = adding ? await readBody(request, collection === 'attachments' ? Math.ceil(ATTACHMENT_LIMIT / 3) * 4 + 4096 : 30_000) : null
    requireWriter(workspace, account.id)
    inTeamTransaction(database, () => {
      const task = taskFor.get(workspace, id)
      if (!task) throw new RequestError(404, 'Task not found')
      if (removing) {
        const result = database.prepare('DELETE FROM team_task_attachments WHERE task_id = ? AND id = ?').run(id, target)
        if (!result.changes) throw new RequestError(404, 'Attachment not found')
        record(workspace, id, task, 'Attachment removed', account)
      } else if (collection === 'comments') {
        addComment(id, body, account)
        record(workspace, id, task, 'Comment added', account)
      } else {
        addAttachment(id, body)
        record(workspace, id, task, 'Attachment added', account)
      }
    })
    json(response, adding ? 201 : 200, { changed: true })
    return true
  }

  return { handleDetails, addAttachment }
}
