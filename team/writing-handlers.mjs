/**======> Reference By Comment <======
 * ===> 01 - Writing Storage
 * ===> 02 - Entry Fields & Relationships
 * ===> 03 - Workspace Writing Routes
 */

import { randomUUID } from 'node:crypto'
import { RequestError, json, readBody } from './http.mjs'

//=====> Writing Storage <=====//

export function createWritingHandler(database, { membershipFor, projectFor, requireWriter }) {
  const entryProjection = `
    SELECT id, title, content, tags, pinned, project_id AS projectId, task_id AS taskId,
      folder_id AS folderId, parent_id AS parentId, created_at AS createdAt, updated_at AS updatedAt, revision
    FROM writing_entries WHERE workspace_id = ? AND kind = ?
  `
  const entryFor = database.prepare(entryProjection + ' AND id = ?')
  const listEntries = database.prepare(entryProjection + ' ORDER BY updated_at DESC, id')
  const folderProjection = `
    SELECT id, kind, name, parent_id AS parentId, created_at AS createdAt
    FROM writing_folders WHERE workspace_id = ? AND kind = ?
  `
  const folderFor = database.prepare(folderProjection + ' AND id = ?')
  const listFolders = database.prepare(folderProjection + ' ORDER BY name, id')
  const taskFor = database.prepare(`
    SELECT t.id FROM tasks t JOIN projects p ON p.id = t.project_id
    WHERE p.workspace_id = ? AND t.id = ?
  `)
  const ancestors = database.prepare(`
    WITH RECURSIVE ancestors(id, parent_id) AS (
      SELECT id, parent_id FROM writing_entries WHERE workspace_id = ? AND kind = ? AND id = ?
      UNION
      SELECT e.id, e.parent_id FROM writing_entries e JOIN ancestors a ON e.id = a.parent_id
      WHERE e.workspace_id = ? AND e.kind = ?
    )
    SELECT 1 FROM ancestors WHERE id = ?
  `)

  //=====> Entry Fields & Relationships <=====//

  function readEntry(entry) {
    return { ...entry, pinned: Boolean(entry.pinned), tags: JSON.parse(entry.tags) }
  }

  function requireEntry(workspace, kind, id, revision) {
    const entry = entryFor.get(workspace, kind, id)
    if (!entry) throw new RequestError(404, 'Entry not found')
    if (entry.revision !== revision) throw new RequestError(409, 'This entry changed. Reload the saved version before editing again.')
    return entry
  }

  function entryFields(body, workspace, kind, id = null) {
    const { title, content, tags, pinned, projectId, taskId, folderId, parentId } = body
    if (typeof title !== 'string' || title.length > 200 || typeof content !== 'string' || content.length > 100_000) {
      throw new RequestError(400, 'Use up to 200 characters for the title and 100,000 for the content.')
    }
    if (typeof pinned !== 'boolean' || !Array.isArray(tags) || tags.length > 30 ||
        tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 60) ||
        (kind === 'documents' && tags.length)) {
      throw new RequestError(400, 'Use at most 30 tags of up to 60 characters on notes.')
    }
    if (projectId !== null && (typeof projectId !== 'string' || !projectFor.get(workspace, projectId))) {
      throw new RequestError(400, 'Choose a project in this workspace.')
    }
    if (taskId !== null && (typeof taskId !== 'string' || !taskFor.get(workspace, taskId))) {
      throw new RequestError(400, 'Choose a task in this workspace.')
    }
    if (folderId !== null && (typeof folderId !== 'string' || !folderFor.get(workspace, kind, folderId))) {
      throw new RequestError(400, 'Choose a folder in this view.')
    }
    if (parentId !== null && (kind !== 'documents' || typeof parentId !== 'string' ||
        !entryFor.get(workspace, kind, parentId) || (id && ancestors.get(workspace, kind, parentId, workspace, kind, id)))) {
      throw new RequestError(400, 'Choose a parent page outside this page and its descendants.')
    }
    return [title, content, JSON.stringify(tags), Number(pinned), projectId, taskId, folderId, parentId]
  }

  function writeEntry(workspace, kind, id, method, body) {
    const now = new Date().toISOString()
    if (method === 'POST') {
      const entryId = randomUUID()
      database.prepare(`
        INSERT INTO writing_entries (
          id, workspace_id, kind, title, content, tags, pinned, project_id, task_id, folder_id, parent_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(entryId, workspace, kind, ...entryFields(body, workspace, kind), now, now)
      return readEntry(entryFor.get(workspace, kind, entryId))
    }

    if (!Number.isSafeInteger(body.revision) || body.revision < 1) throw new RequestError(400, 'An entry revision is required.')
    const entry = requireEntry(workspace, kind, id, body.revision)
    if (method === 'PATCH') {
      database.prepare(`
        UPDATE writing_entries SET title = ?, content = ?, tags = ?, pinned = ?, project_id = ?, task_id = ?,
          folder_id = ?, parent_id = ?, updated_at = ?, revision = revision + 1
        WHERE workspace_id = ? AND kind = ? AND id = ?
      `).run(...entryFields(body, workspace, kind, id), now, workspace, kind, id)
      return readEntry(entryFor.get(workspace, kind, id))
    }

    transaction(() => {
      database.prepare(`
        UPDATE writing_entries SET parent_id = ?, updated_at = ?, revision = revision + 1
        WHERE workspace_id = ? AND kind = ? AND parent_id = ?
      `).run(entry.parentId, now, workspace, kind, id)
      database.prepare('DELETE FROM writing_entries WHERE workspace_id = ? AND kind = ? AND id = ?').run(workspace, kind, id)
    })
    return { changed: true }
  }

  function transaction(write) {
    database.exec('BEGIN IMMEDIATE')
    try {
      write()
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  }

  function writeFolder(workspace, kind, id, method, body) {
    if (method !== 'DELETE' && (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100)) {
      throw new RequestError(400, 'Enter a folder name of up to 100 characters.')
    }
    if (method === 'POST') {
      const { parentId } = body
      if (parentId !== null && (typeof parentId !== 'string' || !folderFor.get(workspace, kind, parentId))) {
        throw new RequestError(400, 'Choose a parent folder in this view.')
      }
      const folderId = randomUUID()
      database.prepare('INSERT INTO writing_folders VALUES (?, ?, ?, ?, ?, ?)')
        .run(folderId, workspace, kind, body.name.trim(), parentId, new Date().toISOString())
      return folderFor.get(workspace, kind, folderId)
    }

    const folder = folderFor.get(workspace, kind, id)
    if (!folder) throw new RequestError(404, 'Folder not found')
    if (method === 'PATCH') {
      database.prepare('UPDATE writing_folders SET name = ? WHERE workspace_id = ? AND kind = ? AND id = ?')
        .run(body.name.trim(), workspace, kind, id)
      return folderFor.get(workspace, kind, id)
    }

    transaction(() => {
      database.prepare('UPDATE writing_folders SET parent_id = ? WHERE workspace_id = ? AND kind = ? AND parent_id = ?')
        .run(folder.parentId, workspace, kind, id)
      database.prepare(`
        UPDATE writing_entries SET folder_id = ?, updated_at = ?, revision = revision + 1
        WHERE workspace_id = ? AND kind = ? AND folder_id = ?
      `).run(folder.parentId, new Date().toISOString(), workspace, kind, id)
      database.prepare('DELETE FROM writing_folders WHERE workspace_id = ? AND kind = ? AND id = ?').run(workspace, kind, id)
    })
    return { changed: true }
  }

  //=====> Workspace Writing Routes <=====//

  async function handleWriting(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/writing\/(notes|documents)(?:\/(entries|folders)(?:\/([\w-]+))?)?$/.exec(pathname)
    if (!route) return false
    const [, workspace, kind, collection, id] = route
    const { method } = request
    const access = membershipFor.get(workspace, account.id)
    if (!access) throw new RequestError(403, 'You do not have workspace access')

    if (method === 'GET' && !collection) {
      json(response, 200, {
        role: access.role, entries: listEntries.all(workspace, kind).map(readEntry), folders: listFolders.all(workspace, kind),
      })
      return true
    }
    if (!collection || !((method === 'POST' && !id) || ((method === 'PATCH' || method === 'DELETE') && id))) {
      throw new RequestError(404, 'Route not found')
    }

    requireWriter(workspace, account.id)
    const body = collection === 'folders' && method === 'DELETE' ? {} : await readBody(request, collection === 'entries' ? 650_000 : 4096)
    requireWriter(workspace, account.id)
    const result = collection === 'entries'
      ? writeEntry(workspace, kind, id, method, body)
      : writeFolder(workspace, kind, id, method, body)
    json(response, method === 'POST' ? 201 : 200, result)
    return true
  }

  return { handleWriting, createEntry: (workspace, kind, body) => writeEntry(workspace, kind, null, 'POST', body) }
}
