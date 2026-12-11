import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { openTeamDatabase } from './db.mjs'

test('team access follows current workspace membership for all existing sessions', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'axiom-team-test-'))
  const portProbe = createServer()
  await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve))
  const { port } = portProbe.address()
  await new Promise(resolve => portProbe.close(resolve))
  const child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
    env: { ...process.env, AXIOM_TEAM_DATA_DIR: folder, AXIOM_TEAM_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const endpoint = `http://127.0.0.1:${port}/api/team`

  async function call(path, { method = 'GET', token, body, origin } = {}) {
    const headers = {}
    if (token) headers.Authorization = `Bearer ${token}`
    if (body) headers['Content-Type'] = 'application/json'
    if (origin) headers.Origin = origin
    const response = await fetch(endpoint + path, { method, headers, body: body && JSON.stringify(body) })
    const data = response.headers.get('Content-Type') === 'application/octet-stream'
      ? Buffer.from(await response.arrayBuffer()) : await response.json()
    return { status: response.status, data }
  }

  try {
    await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(() => { throw new Error('Pilot service exited before starting') }),
    ])
    const credentials = JSON.parse(await readFile(join(folder, 'credentials.json'), 'utf8'))
    const tokens = {}
    for (const { email, password, role } of credentials) {
      const result = await call('/sessions', { method: 'POST', body: { email, password } })
      assert.equal(result.status, 201)
      tokens[role] = result.data.token
      const identity = await call('/me', { token: result.data.token })
      assert.equal(identity.data.account.email, email)
      assert.equal(identity.data.workspaces[0].role, role)
    }
    assert.equal(new Set(Object.values(tokens)).size, 3)
    assert.equal((await call('/me')).status, 401)
    assert.equal((await call('/me', { token: tokens.admin, origin: 'http://unrelated.test' })).status, 403)

    const workspace = '/workspaces/pilot'
    const admin = await call(workspace, { token: tokens.admin })
    const member = admin.data.members.find(entry => entry.role === 'member')
    const viewer = admin.data.members.find(entry => entry.role === 'viewer')
    assert.equal((await call(workspace + '/projects', {
      token: tokens.viewer, method: 'POST', body: { name: 'Forbidden project' },
    })).status, 403)
    assert.equal((await call(workspace + '/members/' + viewer.id, {
      token: tokens.member, method: 'PATCH', body: { role: 'admin' },
    })).status, 403)
    const created = await call(workspace + '/projects', {
      token: tokens.member, method: 'POST', body: { name: 'Shared from Member' },
    })
    assert.equal(created.status, 201)
    assert.equal(created.data.createdBy, 'Pilot Member')
    for (const role of ['admin', 'viewer']) {
      const view = await call(workspace, { token: tokens[role] })
      assert.ok(view.data.projects.some(project => project.id === created.data.id))
    }
    const projectPath = workspace + '/projects/' + created.data.id
    const projectEdit = { name: 'Renamed project', description: 'Shared brief', targetDate: '2027-03-19', revision: 1 }
    assert.equal((await call(projectPath, { token: tokens.viewer, method: 'PATCH', body: projectEdit })).status, 403)
    const revised = await call(projectPath, { token: tokens.member, method: 'PATCH', body: projectEdit })
    assert.equal(revised.status, 200)
    assert.equal(revised.data.targetDate, projectEdit.targetDate)
    assert.equal(revised.data.revision, 2)
    assert.equal((await call(projectPath, { token: tokens.admin, method: 'PATCH', body: projectEdit })).status, 409)
    const draft = { title: 'Team task', status: 'todo', assigneeId: viewer.id, description: '<p>Plan</p>', priority: 'high', dueDate: '2027-04-20' }
    assert.equal((await call(projectPath + '/tasks', { token: tokens.viewer, method: 'POST', body: draft })).status, 403)
    const task = await call(projectPath + '/tasks', { token: tokens.member, method: 'POST', body: draft })
    assert.equal(task.status, 201)
    assert.equal(task.data.updatedBy, 'Pilot Member')
    assert.equal(task.data.revision, 1)
    const board = await call(workspace + '?project=' + created.data.id, { token: tokens.viewer })
    assert.equal(board.data.tasks[0].id, task.data.id)
    assert.deepEqual((await call(workspace, { token: tokens.viewer })).data.tasks, [])
    const taskIndex = await call(workspace + '?view=tasks', { token: tokens.viewer })
    assert.equal(taskIndex.data.taskScope, 'workspace')
    assert.equal(taskIndex.data.tasks[0].projectId, created.data.id)
    const taskPath = projectPath + '/tasks/' + task.data.id
    const concurrentEdits = await Promise.all(['admin', 'member'].map(role => call(taskPath, {
      token: tokens[role], method: 'PATCH', body: { ...draft, status: 'done', revision: 1 },
    })))
    assert.deepEqual(concurrentEdits.map(result => result.status).sort(), [200, 409])
    assert.equal(concurrentEdits.find(result => result.status === 200).data.revision, 2)
    assert.equal((await call(taskPath, {
      token: tokens.member, method: 'PATCH', body: { ...draft, revision: 1 },
    })).status, 409)
    const movedByLegacyClient = await call(taskPath, {
      token: tokens.member, method: 'PATCH',
      body: { title: draft.title, status: 'done', assigneeId: viewer.id, revision: 2 },
    })
    assert.equal(movedByLegacyClient.status, 200)
    assert.equal(movedByLegacyClient.data.priority, draft.priority)
    assert.equal(movedByLegacyClient.data.description, draft.description)
    assert.equal(movedByLegacyClient.data.dueDate, draft.dueDate)

    await verifyWriting(call, workspace, tokens, created.data.id, task.data.id, folder, member.id)
    await verifyProjectLifecycle(call, workspace, tokens)
    await verifyTaskParity(call, workspace, tokens, created.data.id, task.data.id)
    await verifyTaskDependencies(call, workspace, tokens)
    await verifyProjectCopy(call, workspace, tokens)
    await verifySavedViews(call, workspace, tokens, created.data.id)
    const overview = await call(workspace, { token: tokens.member })
    assert.equal(overview.data.projects.find(project => project.id === created.data.id).doneCount, 1)

    assert.equal((await call(workspace + '/members/' + member.id, {
      token: tokens.admin, method: 'PATCH', body: { role: 'viewer' },
    })).status, 200)
    assert.equal((await call(workspace + '/projects', {
      token: tokens.member, method: 'POST', body: { name: 'Forbidden after downgrade' },
    })).status, 403)
    assert.equal((await call(workspace + '/members/' + viewer.id, {
      token: tokens.admin, method: 'DELETE',
    })).status, 200)
    assert.equal((await call(workspace, { token: tokens.viewer })).status, 403)
    assert.equal((await call(workspace + '/writing/notes', { token: tokens.viewer })).status, 403)
    const remaining = await call(workspace + '?project=' + created.data.id, { token: tokens.admin })
    assert.equal(remaining.data.tasks[0].assigneeId, null)
    assert.equal(remaining.data.tasks[0].revision, 4)
    assert.equal(remaining.data.tasks[0].status, 'done')
    assert.equal((await call('/sessions/current', { token: tokens.admin, method: 'DELETE' })).status, 200)
    assert.equal((await call('/me', { token: tokens.admin })).status, 401)
  } finally {
    const exited = child.exitCode === null ? once(child, 'exit') : Promise.resolve()
    child.kill()
    await exited
    const canonical = await realpath(folder)
    const parent = await realpath(tmpdir())
    if (dirname(canonical) === parent && basename(canonical).startsWith('axiom-team-test-')) {
      await rm(canonical, { recursive: true, force: true })
    }
  }
})


async function verifyWriting(call, workspace, tokens, projectId, taskId, folder, memberId) {
  const notes = workspace + '/writing/notes'
  const documents = workspace + '/writing/documents'
  const note = { title: 'Shared notes', content: '<p>Meeting notes</p>', pinned: true, tags: ['Planning'],
    projectId, taskId, folderId: null, parentId: null }
  const location = await call(notes + '/folders', {
    token: tokens.admin, method: 'POST', body: { name: 'Meetings', parentId: null },
  })
  assert.equal(location.status, 201)
  note.folderId = location.data.id
  assert.equal((await call(notes + '/entries', { token: tokens.viewer, method: 'POST', body: note })).status, 403)
  assert.equal((await call(documents + '/entries', { token: tokens.admin, method: 'POST', body: { ...note, tags: [] } })).status, 400)
  const created = await call(notes + '/entries', { token: tokens.member, method: 'POST', body: note })
  assert.equal(created.status, 201)
  assert.deepEqual((await call(notes, { token: tokens.viewer })).data.entries, [created.data])
  const entry = notes + '/entries/' + created.data.id

  const fixture = new DatabaseSync(join(folder, 'team.db'))
  try {
    fixture.prepare('INSERT INTO workspaces VALUES (?, ?)').run('other', 'Other workspace')
    fixture.prepare('INSERT INTO memberships VALUES (?, ?, ?)').run('other', memberId, 'member')
  } finally {
    fixture.close()
  }
  assert.equal((await call('/workspaces/other/writing/notes', { token: tokens.member })).data.entries.length, 0)
  assert.equal((await call('/workspaces/other/writing/notes/entries/'+created.data.id, {
    token: tokens.member, method: 'PATCH', body: { ...note, revision: 1 },
  })).status, 404)
  const concurrent = await Promise.all(['admin', 'member'].map(role => call(entry, {
    token: tokens[role], method: 'PATCH', body: { ...note, title: 'One winner', revision: 1 },
  })))
  assert.deepEqual(concurrent.map(({ status }) => status).sort(), [200, 409])
  assert.equal((await call(notes + '/folders/' + location.data.id, { token: tokens.member, method: 'DELETE' })).status, 200)
  const afterFolder = (await call(notes, { token: tokens.admin })).data.entries[0]
  assert.equal(afterFolder.folderId, null)
  assert.equal(afterFolder.revision, 3)

  const page = { ...note, tags: [], folderId: null }
  const parent = await call(documents + '/entries', { token: tokens.member, method: 'POST', body: page })
  const child = await call(documents + '/entries', {
    token: tokens.member, method: 'POST', body: { ...page, parentId: parent.data.id },
  })
  assert.equal(child.status, 201)
  const parentRoute = documents + '/entries/' + parent.data.id
  assert.equal((await call(parentRoute, {
    token: tokens.member, method: 'PATCH', body: { ...page, revision: 1, parentId: child.data.id },
  })).status, 400)
  assert.equal((await call(parentRoute, { token: tokens.member, method: 'DELETE', body: { revision: 1 } })).status, 200)
  const children = (await call(documents, { token: tokens.viewer })).data.entries
  assert.equal(children.length, 1)
  assert.equal(children[0].parentId, null)
  assert.equal(children[0].revision, 2)
}


async function verifyProjectLifecycle(call, workspace, tokens) {
  const send = (role, path, method = 'GET', body) => call(path, { token: tokens[role], method, body })
  const projects = workspace + '/projects'
  const first = (await send('member', projects, 'POST', { name: 'First ordered project' })).data
  const second = (await send('member', projects, 'POST', { name: 'Second ordered project', color: 'cyan' })).data
  const path = `${projects}/${second.id}`
  assert.equal(first.status, 'active')
  assert.equal(first.color, 'violet')
  assert.equal(second.color, 'cyan')
  assert.equal((await send('viewer', path, 'PATCH', { revision: 1, status: 'paused' })).status, 403)
  assert.equal((await send('member', path, 'PATCH', { revision: 1, color: 'invalid' })).status, 400)
  const foreign = (await send('member', '/workspaces/other/projects', 'POST', { name: 'Foreign project' })).data
  assert.equal((await send('member', path, 'PATCH', { revision: 1, beforeId: foreign.id })).status, 400)
  const moved = await send('member', path, 'PATCH', { revision: 1, beforeId: first.id })
  assert.equal(moved.status, 200)
  assert.equal((await send('member', path, 'PATCH', { revision: 1, status: 'paused' })).status, 409)
  const paused = (await send('member', path, 'PATCH', { revision: moved.data.revision, status: 'paused' })).data
  const legacyEdit = await send('member', path, 'PATCH', { revision: paused.revision, name: paused.name, description: 'Updated brief' })
  assert.equal(legacyEdit.data.color, 'cyan')
  assert.equal(legacyEdit.data.status, 'paused')
  assert.equal((await send('admin', path, 'DELETE', { revision: legacyEdit.data.revision })).status, 409)

  const task = (await send('member', path + '/tasks', 'POST', { title: 'Project task', status: 'todo', assigneeId: null })).data
  const taskPath = `${workspace}/tasks/${task.id}`
  assert.equal((await send('member', taskPath + '/attachments', 'POST', { name: 'test.txt', data: 'aGk=' })).status, 201)
  assert.equal((await send('member', path + '/milestones', 'POST', { title: 'Project milestone', taskIds: [task.id] })).status, 201)
  const notes = workspace + '/writing/notes'
  const createdNote = await send('member', notes + '/entries', 'POST', { title: 'Keep this note', content: 'Shared writing', tags: [],
    pinned: false, projectId: second.id, taskId: task.id, folderId: null, parentId: null })
  assert.equal(createdNote.status, 201)
  const note = createdNote.data
  const archived = await send('member', path, 'PATCH', { revision: legacyEdit.data.revision, status: 'done' })
  assert.equal(archived.data.status, 'done')
  assert.equal((await send('viewer', taskPath)).status, 200)
  assert.equal((await send('member', path, 'DELETE', { revision: archived.data.revision })).status, 403)
  const restored = await send('member', path, 'PATCH', { revision: archived.data.revision, status: 'active' })
  assert.equal(restored.data.status, 'active')
  const ordered = (await send('viewer', workspace)).data.projects.map(({ id }) => id)
  assert.ok(ordered.indexOf(second.id) < ordered.indexOf(first.id))
  const activity = (await send('viewer', path + '/activity')).data.flatMap(({ changes }) => changes)
  for (const change of ['Project reordered', 'Project paused', 'Project archived', 'Project restored']) assert.ok(activity.includes(change))

  const finalArchive = await send('member', path, 'PATCH', { revision: restored.data.revision, status: 'done' })
  assert.equal((await send('admin', path, 'DELETE', { revision: archived.data.revision })).status, 409)
  assert.equal((await send('admin', path, 'DELETE', { revision: finalArchive.data.revision })).status, 200)
  assert.equal((await send('viewer', taskPath)).status, 404)
  assert.equal((await send('viewer', workspace)).data.projects.some(({ id }) => id === second.id), false)
  const savedNote = (await send('viewer', notes)).data.entries.find(({ id }) => id === note.id)
  assert.deepEqual([savedNote.projectId, savedNote.taskId, savedNote.content], [null, null, 'Shared writing'])
  assert.equal(savedNote.revision, note.revision + 1)
}

async function verifyTaskDependencies(call, workspace, tokens) {
  const write = (path, method, body) => call(path, { token: tokens.member, method, body })
  const projects = workspace + '/projects'
  const project = (await write(projects, 'POST', { name: 'Dependency checks' })).data
  const otherProject = (await write(projects, 'POST', { name: 'Outside dependency scope' })).data
  const path = `${projects}/${project.id}/tasks`
  const draft = { title: 'Prerequisite', status: 'todo', assigneeId: null }
  const blocker = (await write(path, 'POST', draft)).data
  const dependent = (await write(path, 'POST', { ...draft, title: 'Dependent', blockedBy: [blocker.id] })).data
  assert.deepEqual(dependent.blockedBy, [blocker.id])
  const downstream = (await write(path, 'POST', { ...draft, title: 'Downstream', blockedBy: [dependent.id] })).data
  const foreign = (await write(`${projects}/${otherProject.id}/tasks`, 'POST', draft)).data
  const dependentPath = `${path}/${dependent.id}`
  const stablePath = `${workspace}/tasks/${dependent.id}`
  const blockerPath = `${path}/${blocker.id}`

  assert.equal((await call(dependentPath, { token: tokens.viewer, method: 'PATCH', body: { ...dependent, blockedBy: [] } })).status, 403)
  assert.equal((await write(blockerPath, 'PATCH', { ...blocker, blockedBy: [downstream.id] })).status, 400)
  for (const invalid of [dependent.id, foreign.id]) {
    assert.equal((await write(dependentPath, 'PATCH', { ...dependent, blockedBy: [invalid] })).status, 400)
  }
  for (const [taskPath, task] of [[blockerPath, blocker], [`${path}/${downstream.id}`, downstream]]) {
    assert.equal((await write(taskPath, 'PATCH', { ...task, projectId: otherProject.id })).status, 409)
  }
  const cleared = await write(dependentPath, 'PATCH', { ...dependent, blockedBy: [] })
  assert.equal(cleared.status, 200)
  assert.deepEqual(cleared.data.blockedBy, [])
  assert.equal((await write(dependentPath, 'PATCH', dependent)).status, 409)
  const restored = await write(dependentPath, 'PATCH', { ...cleared.data, blockedBy: [blocker.id] })
  assert.equal(restored.status, 200)
  const legacy = await write(dependentPath, 'PATCH', { ...draft, revision: restored.data.revision })
  assert.equal(legacy.status, 200)
  assert.deepEqual(legacy.data.blockedBy, [blocker.id])
  const activity = (await call(stablePath + '/activity', { token: tokens.viewer })).data
  assert.ok(activity.some((event) => event.changes.includes('Blocking tasks updated')))
  assert.equal((await write(blockerPath, 'DELETE', { revision: blocker.revision })).status, 200)
  const afterDelete = (await call(stablePath, { token: tokens.viewer })).data
  assert.deepEqual(afterDelete.blockedBy, [])
  assert.equal(afterDelete.revision, legacy.data.revision + 1)
  assert.equal((await write(dependentPath, 'PATCH', legacy.data)).status, 409)
}

async function verifyTaskParity(call, workspace, tokens, projectId, existingTaskId) {
  const writer = (path, method, body) => call(path, { token: tokens.member, method, body })
  const admin = (path, method, body) => call(path, { token: tokens.admin, method, body })
  const viewer = (path, method = 'GET', body) => call(path, { token: tokens.viewer, method, body })
  const workflow = workspace + '/workflow'
  assert.equal((await writer(workflow, 'POST', { label: 'Blocked', role: 'backlog' })).status, 403)
  const qa = await admin(workflow, 'POST', { label: 'Ready for QA', role: 'done' })
  assert.equal(qa.status, 201)
  const renamed = await admin(workflow + '/' + qa.data.id, 'PATCH', { label: 'Testing QA' })
  assert.equal(renamed.data.role, 'done')
  const base = workspace + '/projects/' + projectId
  const destination = (await writer(workspace + '/projects', 'POST', { name: 'Destination' })).data
  const draft = { title: 'Lifecycle', status: 'done', assigneeId: null, workflowStatusId: qa.data.id,
    checklist: [{ id: 'test', text: 'Verify output', done: true }], labels: ['backend', 'qa'], parentId: existingTaskId }
  assert.equal((await writer(base + '/tasks', 'POST', { ...draft, status: 'todo' })).status, 400)
  const created = await writer(base + '/tasks', 'POST', draft)
  assert.equal(created.status, 201)
  const task = created.data
  assert.match(task.key, /^TEAM-\d+$/)
  assert.equal(task.parentId, existingTaskId)
  assert.deepEqual(task.checklist, draft.checklist)
  assert.deepEqual(task.labels, draft.labels)
  const stable = workspace + '/tasks/' + task.id
  const oldPath = base + '/tasks/' + task.id
  assert.equal((await writer(oldPath, 'PATCH', { ...draft, parentId: task.id, revision: 1 })).status, 400)
  assert.equal((await viewer(oldPath, 'DELETE', { revision: 1 })).status, 403)
  assert.equal((await viewer(stable + '/comments', 'POST', { text: 'Viewer edit' })).status, 403)
  assert.equal((await writer(stable + '/comments', 'POST', { text: 'Checked locally' })).status, 201)
  assert.equal((await writer(stable + '/attachments', 'POST', { name: '../invalid', data: 'aGk=' })).status, 400)
  assert.equal((await writer(stable + '/attachments', 'POST', { name: 'check.txt', data: 'aGk=' })).status, 201)
  const details = (await viewer(stable + '/details')).data
  assert.equal(details.comments[0].author, 'Pilot Member')
  assert.equal(details.comments[0].body, 'Checked locally')
  assert.equal(details.attachments[0].size, 2)
  const filePath = stable + '/attachments/' + details.attachments[0].id
  assert.deepEqual((await viewer(filePath)).data, Buffer.from('hi'))
  assert.equal((await viewer(filePath, 'DELETE')).status, 403)
  assert.equal((await writer(filePath, 'DELETE')).status, 200)
  assert.equal((await viewer(filePath)).status, 404)

  const milestonePath = base + '/milestones'
  const milestone = await writer(milestonePath, 'POST', { title: 'QA checkpoint', dueDate: '2027-04-10', taskIds: [task.id] })
  assert.equal(milestone.status, 201)
  assert.equal((await viewer(milestonePath)).data[0].taskIds[0], task.id)
  const editMilestone = milestonePath + '/' + milestone.data.id
  assert.equal((await viewer(editMilestone, 'PATCH', { ...milestone.data, status: 'done' })).status, 403)
  assert.equal((await writer(editMilestone, 'PATCH', { ...milestone.data, status: 'done' })).status, 200)
  const moving = { ...draft, parentId: null, projectId: destination.id, revision: task.revision }
  assert.equal((await writer(oldPath, 'PATCH', { ...moving, projectId: 'foreign' })).status, 404)
  const moved = await writer(oldPath, 'PATCH', moving)
  assert.equal(moved.status, 200)
  assert.equal(moved.data.key, task.key)
  assert.equal((await writer(oldPath, 'PATCH', moving)).status, 409)
  assert.equal((await viewer(stable)).data.projectId, destination.id)
  assert.deepEqual((await viewer(milestonePath)).data[0].taskIds, [])
  assert.equal((await writer(editMilestone, 'DELETE', { revision: 2 })).status, 409)
  assert.equal((await writer(editMilestone, 'DELETE', { revision: 3 })).status, 200)

  //===> Removing a Custom Column Preserves Its Completion Role <===//
  assert.equal((await admin(workflow + '/' + qa.data.id, 'DELETE')).status, 200)
  const reset = (await viewer(stable)).data
  assert.equal(reset.status, 'done')
  assert.equal(reset.workflowStatusId, null)
  const moveEvent = (await viewer(stable + '/activity')).data.find((event) => event.changes.includes('Task moved between projects'))
  assert.deepEqual(moveEvent.projectIds, [destination.id, projectId])
  assert.equal(moveEvent.actor, 'Pilot Member')
  const destPath = workspace + '/projects/' + destination.id
  const notes = workspace + '/writing/notes/entries'
  const note = await writer(notes, 'POST', { title: 'Keep after delete', content: '', tags: [], pinned: false,
    projectId: destination.id, taskId: task.id, parentId: null, folderId: null })
  assert.equal(note.status, 201)
  assert.equal((await writer(destPath + '/tasks/' + task.id, 'DELETE', { revision: moved.data.revision })).status, 409)
  assert.equal((await writer(destPath + '/tasks/' + task.id, 'DELETE', { revision: reset.revision })).status, 200)
  assert.equal((await viewer(stable)).status, 404)
  assert.equal((await viewer(workspace + '/writing/notes')).data.entries.find(({ id }) => id === note.data.id).taskId, null)
  assert.ok((await viewer(destPath + '/activity')).data.some((event) => event.changes.includes('Task deleted')))
  const next = await writer(destPath + '/tasks', 'POST', { title: 'Backlog task', status: 'backlog', assigneeId: null })
  assert.equal(next.status, 201)
  assert.notEqual(next.data.key, task.key)
}

test('older pilot tasks and their writing links gain stable keys and keep their revisions', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'axiom-team-migration-'))
  t.after(async () => {
    const canonical = await realpath(folder)
    if (dirname(canonical) === await realpath(tmpdir()) && basename(canonical).startsWith('axiom-team-migration-')) {
      await rm(canonical, { recursive: true, force: true })
    }
  })
  const old = new DatabaseSync(join(folder, 'team.db'))
  old.exec(`
    CREATE TABLE accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
    INSERT INTO accounts VALUES ('a', 'a@local.test', 'Legacy User', '', '');
    CREATE TABLE workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    INSERT INTO workspaces VALUES ('w', 'Legacy Workspace');
    CREATE TABLE projects (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id), name TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES accounts(id));
    INSERT INTO projects VALUES ('p', 'w', 'Legacy Project', 'a');
    INSERT INTO projects VALUES ('first', 'w', 'Earlier in the alphabet', 'a');
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), title TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done')),
      assignee_id TEXT REFERENCES accounts(id), updated_by TEXT NOT NULL REFERENCES accounts(id),
      updated_at TEXT NOT NULL, revision INTEGER NOT NULL
    );
    INSERT INTO tasks VALUES ('task-a', 'p', 'Existing', 'in_progress', 'a', 'a', '2025-12-01', 7);
    CREATE TABLE task_refs (id TEXT, task_id TEXT REFERENCES tasks(id));
    INSERT INTO task_refs VALUES ('doc', 'task-a');
  `)
  old.close()
  for (let run = 0; run < 2; run++) {
    const migrated = openTeamDatabase(folder)
    try {
      const task = migrated.prepare('SELECT task_number, priority, revision FROM tasks WHERE id = ?').get('task-a')
      assert.deepEqual({ ...task }, { task_number: 1, priority: 'none', revision: 7 })
      assert.equal(migrated.prepare('SELECT task_id FROM task_refs').get().task_id, 'task-a')
      const projects = migrated.prepare('SELECT id, status, color FROM projects ORDER BY sort_order').all().map(row => ({ ...row }))
      assert.deepEqual(projects, run === 0 ? [
        { id: 'first', status: 'active', color: 'violet' }, { id: 'p', status: 'active', color: 'violet' },
      ] : [
        { id: 'p', status: 'paused', color: 'rose' }, { id: 'first', status: 'active', color: 'violet' },
      ])
      if (run === 0) migrated.exec("UPDATE projects SET sort_order = 1 WHERE id = 'first'; UPDATE projects SET sort_order = 0, status = 'paused', color = 'rose' WHERE id = 'p';")
      assert.deepEqual(migrated.prepare('PRAGMA foreign_key_check').all(), [])
    } finally {
      migrated.close()
    }
  }
})


async function verifyProjectCopy(call, workspace, tokens) {
  const path = workspace + '/project-copies'
  const send = (token, body) => call(path, { method: 'POST', token, body })
  const project = { name: 'Selected project copy', description: 'Shared brief', targetDate: '2027-05-12' }
  const task = { title: 'Selected parent', status: 'todo', priority: 'high', ref: 1, parentRef: null }
  const payload = { operationId: 'example-copy', project, tasks: [
    { ...task, title: 'Selected child', status: 'done', ref: 2, parentRef: 1 },
    task,
  ], notes: [{ ref: 1, parentRef: null, taskRef: 1, title: 'Selected note', content: 'Team note', tags: [], pinned: false }],
    documents: [
      { ref: 2, parentRef: 1, taskRef: 2, title: 'Child page', content: '', tags: [], pinned: false },
      { ref: 1, parentRef: null, taskRef: null, title: 'Parent page', content: '', tags: [], pinned: false },
    ],
    milestones: [{ title: 'Shared checkpoint', dueDate: null, status: 'open', taskRefs: [1, 2] }],
    attachments: [{ taskRef: 2, name: 'copy.txt', data: 'aGk=' }],
  }
  assert.equal((await send(tokens.viewer, payload)).status, 403)
  const attempts = await Promise.all([send(tokens.member, payload), send(tokens.member, payload)])
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 201])
  assert.deepEqual(attempts[0].data, attempts[1].data)
  const { projectId, taskCount } = attempts[0].data
  assert.equal(taskCount, 2)
  const shared = await call(workspace + '?project=' + projectId, { token: tokens.viewer })
  const parent = shared.data.tasks.find(({ title }) => title === 'Selected parent')
  const child = shared.data.tasks.find(({ title }) => title === 'Selected child')
  assert.match(parent.key, /^TEAM-\d+$/)
  assert.equal(child.parentId, parent.id)
  assert.equal(child.assigneeId, null)
  const notes = await call(workspace + '/writing/notes', { token: tokens.viewer })
  assert.equal(notes.data.entries.find(({ title }) => title === 'Selected note').taskId, parent.id)
  const documents = await call(workspace + '/writing/documents', { token: tokens.viewer })
  const childPage = documents.data.entries.find(({ title }) => title === 'Child page')
  assert.equal(childPage.parentId, documents.data.entries.find(({ title }) => title === 'Parent page').id)
  assert.equal(childPage.taskId, child.id)
  const taskDetails = await call(workspace + '/tasks/' + child.id + '/details', { token: tokens.viewer })
  const attachment = taskDetails.data.attachments[0]
  assert.equal(attachment.name, 'copy.txt')
  assert.deepEqual((await call(workspace + '/tasks/' + child.id + '/attachments/' + attachment.id, { token: tokens.viewer })).data, Buffer.from('hi'))
  const milestones = await call(workspace + '/projects/' + projectId + '/milestones', { token: tokens.viewer })
  assert.deepEqual(new Set(milestones.data[0].taskIds), new Set([parent.id, child.id]))
  assert.equal(shared.data.projects.find(({ id }) => id === projectId).targetDate, project.targetDate)
  const invalid = { ...payload, operationId: 'bad-copy', project: { ...project, name: 'Rollback check' }, tasks: [
    task,
    { ...task, ref: 2, title: '' },
  ] }
  assert.equal((await send(tokens.member, invalid)).status, 400)
  const rest = (await call(workspace, { token: tokens.member })).data
  assert.equal(rest.projects.filter(({ name }) => name === project.name).length, 1)
  assert.equal(rest.projects.some(({ name }) => name === 'Rollback check'), false)
  assert.equal((await send(tokens.member, { ...invalid, tasks: [task], documents: [], milestones: [], attachments: [] })).status, 201)
}

async function verifySavedViews(call, workspace, tokens, projectId) {
  const member = (path, method, body) => call(path, { token: tokens.member, method, body })
  const viewer = (path, method = 'GET', body) => call(path, { token: tokens.viewer, method, body })
  const views = workspace + '/views'
  assert.equal((await viewer(views, 'POST', { name: 'Forbidden', filters: {} })).status, 403)

  const filters = { status: 'todo', project: 'all', query: 'ship', priority: 'high', view: 'list', sort: 'priority' }
  const created = await member(views, 'POST', { name: 'My todo', filters, projectId })
  assert.equal(created.status, 201)
  assert.equal(created.data.name, 'My todo')
  assert.deepEqual(created.data.filters, filters)

  //===> Views Are Scoped To The Project They Were Saved In <===//
  assert.ok((await viewer(workspace + '?project=' + projectId)).data.savedViews.some((view) => view.id === created.data.id))
  assert.equal((await viewer(workspace + '?view=tasks')).data.savedViews.some((view) => view.id === created.data.id), false)
  assert.equal((await viewer(workspace)).data.savedViews.some((view) => view.id === created.data.id), false)

  //===> Workspace-Scoped Views Live Outside Any Project <===//
  const workspaceView = await member(views, 'POST', { name: 'All open', filters: { ...filters, status: 'all' }, projectId: null })
  assert.equal(workspaceView.status, 201)
  assert.ok((await viewer(workspace + '?view=tasks')).data.savedViews.some((view) => view.id === workspaceView.data.id))
  assert.equal((await viewer(workspace + '?project=' + projectId)).data.savedViews.some((view) => view.id === workspaceView.data.id), false)

  assert.equal((await member(views, 'POST', { name: '', filters: {} })).status, 400)
  assert.equal((await member(views, 'POST', { name: 'Bad project', filters: {}, projectId: 'missing' })).status, 404)
  assert.equal((await member(views + '/' + created.data.id, 'DELETE')).status, 200)
  assert.equal((await member(views + '/' + created.data.id, 'DELETE')).status, 404)
}


test('company deployment provisions by invitation and restores without active access tokens', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'axiom-team-company-'))
  const probe = createServer()
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve))
  const { port } = probe.address()
  await new Promise((resolve) => probe.close(resolve))
  const host = 'team.example.test'
  const publicOrigin = 'https://' + host
  const env = { ...process.env, AXIOM_TEAM_DATA_DIR: join(folder, 'company'),
    AXIOM_TEAM_PORT: String(port), AXIOM_TEAM_PUBLIC_ORIGIN: publicOrigin }
  const file = (name) => fileURLToPath(new URL(name, import.meta.url))
  const command = (...args) => promisify(execFile)(process.execPath, [file('./admin.mjs'), ...args], { env })
  const endpoint = 'http://127.0.0.1:' + port + '/api/team'
  let server
  t.after(async () => {
    if (server && server.exitCode === null) {
      const exited = once(server, 'exit')
      server.kill()
      await exited
    }
    const canonical = await realpath(folder)
    if (dirname(canonical) === await realpath(tmpdir()) && basename(canonical).startsWith('axiom-team-company-')) {
      await rm(canonical, { recursive: true, force: true })
    }
  })

  const bootstrap = await command('bootstrap', 'Engineering', 'admin@example.test')
  const link = new URL(bootstrap.stdout.trim())
  const token = new URLSearchParams(link.hash.slice(1)).get('invite')
  assert.equal(link.origin, publicOrigin)
  await assert.rejects(access(join(env.AXIOM_TEAM_DATA_DIR, 'credentials.json')))
  server = spawn(process.execPath, [file('./server.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw new Error('Company server exited') })])

  function request(path, method = 'GET', data, bearer, headers = {}) {
    return new Promise((resolve, reject) => {
      const body = data ? JSON.stringify(data) : undefined
      const result = httpRequest(endpoint + path, {
        method, headers: { Host: host, 'X-Forwarded-Proto': 'https', Origin: publicOrigin,
          ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
          ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {}),
          ...headers },
      }, (response) => {
        const payload = []
        response.on('data', (chunk) => payload.push(chunk))
        response.on('error', reject)
        response.on('end', () => resolve({ status: response.statusCode, data: JSON.parse(Buffer.concat(payload)) }))
      })
      result.on('error', reject)
      result.end(body)
    })
  }

  const pass = 'long isolated test password'
  assert.equal((await request('/me', 'GET', undefined, undefined, { 'X-Forwarded-Proto': 'http' })).status, 403)
  assert.equal((await request('/me', 'GET', undefined, undefined, { Origin: 'https://other.example.test' })).status, 403)
  assert.equal((await request('/invitations/accept', 'POST', { token, name: 'Company Admin', password: pass })).status, 201)
  assert.equal((await request('/invitations/accept', 'POST', { token, name: 'Other Admin', password: pass })).status, 404)
  const signIn = (email) => request('/sessions', 'POST', { email, password: pass })
  const admin = (await signIn('admin@example.test')).data.token
  const identity = (await request('/me', 'GET', undefined, admin)).data
  assert.equal(identity.workspaces[0].role, 'admin')
  const workspace = '/workspaces/' + identity.workspaces[0].id
  const invites = workspace + '/invitations'
  const createInvite = (email) => request(invites, 'POST', { email, role: 'viewer' }, admin)
  const invite = (await createInvite('viewer@example.test')).data
  const viewerToken = new URLSearchParams(new URL(invite.url).hash.slice(1)).get('invite')
  assert.equal((await request('/invitations/accept', 'POST', { token: viewerToken, name: 'Company Viewer', password: pass })).status, 201)
  const viewer = (await signIn('viewer@example.test')).data.token
  assert.equal((await request(invites, 'GET', undefined, viewer)).status, 403)
  const removed = (await createInvite('revoke@example.test')).data
  assert.equal((await request(invites + '/' + removed.id, 'DELETE', undefined, admin)).status, 200)
  await createInvite('pending@example.test')
  const output = join(folder, 'backup.db')
  const restored = join(folder, 'restore')
  await command('backup', output)
  await command('restore', output, restored)
  await assert.rejects(command('restore', output, restored))
  const recovered = new DatabaseSync(join(restored, 'team.db'), { readOnly: true })
  try {
    assert.equal(recovered.prepare('SELECT COUNT(*) AS count FROM memberships').get().count, 2)
    assert.equal(recovered.prepare('SELECT COUNT(*) AS count FROM team_invitations').get().count, 0)
    assert.equal(recovered.prepare('SELECT COUNT(*) AS count FROM sessions').get().count, 0)
  } finally {
    recovered.close()
  }
})
