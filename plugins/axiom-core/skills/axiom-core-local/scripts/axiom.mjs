/**======> Reference By Comment <======
 * ===> 01 - Local API Operations
 * ===> 02 - Connection Settings
 * ===> 03 - Request & Output
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

//=====> Local API Operations <=====//

const DEFAULT_PORT = 47615
const RECORD_ID = '[A-Za-z0-9_~.-]+'
const WRITING_RECORD = new RegExp('^/v1/(?:notes|documents)/' + RECORD_ID + '$')
const TOOL_ROUTE = /^\/v1\/tools\/(?:resize|convert|tint|palette|contrast)$/
const READ_ROUTE = new RegExp(
  '^/v1/(?:health|version|snapshot|openapi\\.json|tools|(?:projects|issues|notes|documents)(?:/' +
    RECORD_ID + ')?|library/(?:overview|categories|roots|runs|items(?:/' + RECORD_ID + ')?))$',
)
const ISSUE_RECORD = new RegExp('^/v1/issues/' + RECORD_ID + '$')
const CREATE_ROUTE = /^\/v1\/(?:projects|issues|notes|documents)$/
const USAGE = 'Usage: node axiom.mjs [--desktop-settings] GET|POST|PATCH|DELETE /v1/path [json-file|-]'

function parseRequest() {
  const { values, positionals } = parseArgs({
    options: { 'desktop-settings': { type: 'boolean' } },
    allowPositionals: true,
  })
  const [method, path, input, extra] = positionals
  if (!method || !path || extra !== undefined || path.includes('#') || /\s/.test(path)) {
    throw new Error(USAGE)
  }
  const pathname = path.split('?')[0]
  const hasRelativeSegment = pathname.split('/').some((segment) => segment === '.' || segment === '..')
  const valid = (
    method === 'GET' && READ_ROUTE.test(pathname) && input === undefined ||
    method === 'POST' && (CREATE_ROUTE.test(path) || TOOL_ROUTE.test(path)) && input !== undefined ||
    method === 'PATCH' && path === pathname && (ISSUE_RECORD.test(path) || WRITING_RECORD.test(path)) && input !== undefined ||
    method === 'DELETE' && WRITING_RECORD.test(path) && input === undefined
  )
  if (!valid || hasRelativeSegment) throw new Error('Use a supported Axiom Local API route. ' + USAGE)
  return { desktopSettings: values['desktop-settings'], method, path, pathname, input }
}

function jsonBody(input) {
  if (input === undefined) return undefined
  try {
    const value = JSON.parse(readFileSync(input === '-' ? 0 : input, 'utf8').replace(/^\uFEFF/, ''))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error()
    return JSON.stringify(value)
  } catch {
    throw new Error('Supply one JSON object through stdin or a readable JSON file.')
  }
}

//=====> Connection Settings <=====//

async function settingsFromDesktop() {
  if (process.platform !== 'win32' || !process.env.APPDATA) {
    throw new Error('Windows desktop settings are unavailable. Use the Local API environment variables.')
  }
  const { DatabaseSync } = await import('node:sqlite')
  let database
  try {
    database = new DatabaseSync(join(process.env.APPDATA, 'com.axiom.core', 'axiom.db'), { readOnly: true })
    const rows = database.prepare("SELECT key, value FROM meta WHERE key IN ('api.port', 'api.token')").all()
    const settings = Object.fromEntries(rows.map(({ key, value }) => [key, value]))
    return { port: settings['api.port'], token: settings['api.token'] }
  } catch {
    throw new Error('Could not read the installed Axiom Core settings. Check User → Local API.')
  } finally {
    database?.close()
  }
}

//=====> Request & Output <=====//

async function request(base, path, { method = 'GET', headers, body } = {}) {
  let response
  try {
    const timeout = path.startsWith('/v1/tools/') ? 30000 : 8000
    response = await fetch(base + path, { method, headers, body, redirect: 'error', signal: AbortSignal.timeout(timeout) })
  } catch {
    const hint = method === 'GET' ? 'Check that the app is running and Local API is enabled.'
      : 'Check the saved task before retrying a write.'
    throw new Error('Axiom Core did not return a response. ' + hint)
  }
  if (!response.ok) {
    const hint = response.status === 401 ? ' Check the Local API token.' : ''
    throw new Error('Axiom Core returned HTTP ' + response.status + '.' + hint)
  }
  try {
    return await response.json()
  } catch {
    throw new Error('The local service did not return an Axiom JSON response.')
  }
}

async function main() {
  const { desktopSettings, method, path, pathname, input } = parseRequest()
  const body = jsonBody(input)
  const settings = desktopSettings ? await settingsFromDesktop() : {
    port: process.env.AXIOM_LOCAL_API_PORT,
    token: process.env.AXIOM_LOCAL_API_TOKEN,
  }
  const port = Number(settings.port ?? DEFAULT_PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Use a valid Local API port.')
  const base = 'http://127.0.0.1:' + port
  const health = await request(base, '/v1/health')
  if (health?.name !== 'Axiom Core' || health.ok !== true) throw new Error('The local endpoint is not Axiom Core.')
  if (pathname === '/v1/health') {
    console.log(JSON.stringify(health))
    return
  }

  const token = settings.token?.trim()
  if (!token || /\s/.test(token)) throw new Error('Set the Local API token privately or use --desktop-settings.')
  const headers = { Authorization: 'Bearer ' + token }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  console.log(JSON.stringify(await request(base, path, { method, headers, body })))
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
