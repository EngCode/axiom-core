import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { teamDeployment } from './deployment.mjs'
import { createInvitationHandlers } from './invitation-handlers.mjs'
import { openTeamDatabase } from './db.mjs'
import { RequestError, json } from './http.mjs'
import { createSessionHandlers } from './session-handlers.mjs'
import { createProjectCopyHandler } from './project-copy-handler.mjs'
import { createTaskDetailsHandler } from './task-details-handlers.mjs'
import { createMilestoneHandler } from './milestone-handlers.mjs'
import { createActivity } from './activity.mjs'
import { createWorkflow } from './workflow-handlers.mjs'
import { createTaskHandlers } from './task-handlers.mjs'
import { createWritingHandler } from './writing-handlers.mjs'
import { createSavedViewsHandler } from './saved-views-handlers.mjs'
import { createWorkspaceAccess, createWorkspaceHandler } from './workspace-handlers.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const config = teamDeployment(root)
const { port } = config
const database = openTeamDatabase(config.dataDir, { pilot: !config.production })

const access = createWorkspaceAccess(database)
const sessions = createSessionHandlers(database)
const invitations = createInvitationHandlers(database, access, config.publicOrigin)
const activity = createActivity(database, access)
const { handleDetails: handleTaskDetails, addAttachment } = createTaskDetailsHandler(database, access, activity)
const { handleMilestone, createMilestone } = createMilestoneHandler(database, access, activity)
const workflow = createWorkflow(database, access, activity)
const tasks = createTaskHandlers(database, access, { activity, workflow })
const { handleWriting, createEntry } = createWritingHandler(database, access)
const savedViews = createSavedViewsHandler(database, access)
const handleProjectCopy = createProjectCopyHandler(database, access, {
  createTask: tasks.createTask, createMilestone, createEntry, addAttachment,
}, activity)
const handleWorkspace = createWorkspaceHandler(database, access, tasks, { activity, workflow, viewsFor: savedViews.viewsFor })

async function api(request, response, pathname, searchParams) {
  if (request.method === 'POST' && pathname === '/api/team/sessions') {
    return sessions.signIn(request, response)
  }

  if (request.method === 'POST' && pathname === '/api/team/invitations/accept') return invitations.acceptInvite(request, response)

  const identity = sessions.authenticate(request)
  if (sessions.handle(request, response, pathname, identity)) return
  if (activity.handle(request, response, pathname, identity.account)) return
  if (await invitations.handle(request, response, pathname, identity.account)) return
  if (await handleTaskDetails(request, response, pathname, identity.account)) return
  if (await handleMilestone(request, response, pathname, identity.account)) return
  if (await workflow.handle(request, response, pathname, identity.account)) return
  if (await handleProjectCopy(request, response, pathname, identity.account)) return
  if (await tasks.handle(request, response, pathname, identity.account)) return
  if (await handleWriting(request, response, pathname, identity.account)) return
  if (await savedViews.handle(request, response, pathname, identity.account)) return
  return handleWorkspace(request, response, pathname, searchParams, identity.account)
}

const dist = resolve(root, 'dist')
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
}

function web(request, response, pathname) {
  if (request.method !== 'GET') throw new RequestError(404, 'Route not found')
  if (pathname === '/') {
    response.writeHead(302, { Location: '/team' })
    return response.end()
  }
  const teamRoute = /^\/team(?:\/(?:tasks|calendar|notes|documents)|\/projects\/[\w-]+)?\/?$/.test(pathname)
  const file = resolve(dist, teamRoute ? 'index.html' : '.' + decodeURIComponent(pathname))
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile() ||
      !realpathSync(file).startsWith(realpathSync(dist) + sep)) {
    throw new RequestError(teamRoute ? 503 : 404, teamRoute ? 'Build the frontend first with pnpm build' : 'File not found')
  }
  response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' })
  createReadStream(file).on('error', () => response.destroy()).pipe(response)
}

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  const origin = request.headers.origin
  try {
    if (!config.hosts.has(request.headers.host) || (origin && !config.origins.has(origin)) ||
        (config.production && request.headers['x-forwarded-proto'] !== 'https')) {
      throw new RequestError(403, 'This Team deployment rejected the request origin')
    }
    if (origin) {
      response.setHeader('Access-Control-Allow-Origin', origin)
      response.setHeader('Vary', 'Origin')
    }
    const { pathname, searchParams } = new URL(request.url, `http://127.0.0.1:${port}`)
    if (request.method === 'OPTIONS' && pathname.startsWith('/api/team/')) {
      response.writeHead(204, {
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      })
      return response.end()
    }
    if (pathname.startsWith('/api/team/')) await api(request, response, pathname, searchParams)
    else web(request, response, pathname)
  } catch (error) {
    if (!(error instanceof RequestError)) console.error(error.message)
    if (!response.headersSent) json(response, error.status ?? 500, { error: error.status ? error.message : 'Team service error' })
    else response.destroy()
  }
})

server.listen(port, '127.0.0.1', () => console.log('Axiom Team service: ' + config.publicOrigin + '/team'))
