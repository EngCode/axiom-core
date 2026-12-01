import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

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
    return { status: response.status, data: await response.json() }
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
