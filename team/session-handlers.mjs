/**======> Reference By Comment <======
 * ===> 01 - Session Handlers
 */

import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { RequestError, json, readBody } from './http.mjs'

//=====> Session Handlers <=====//

const digest = value => createHash('sha256').update(value).digest('hex')
export const passwordHash = (password, salt) => scryptSync(password, salt, 64)

export function createSessionHandlers(database) {
  const loginAccount = database.prepare('SELECT * FROM accounts WHERE email = ?')
  const sessionAccount = database.prepare(`
    SELECT a.id, a.email, a.name FROM sessions s
    JOIN accounts a ON a.id = s.account_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `)
  const workspacesFor = database.prepare(`
    SELECT w.id, w.name, m.role FROM memberships m
    JOIN workspaces w ON w.id = m.workspace_id WHERE m.account_id = ? ORDER BY w.name
  `)

  const dummyHash = Buffer.alloc(64)
  let attemptsInWindow = 0
  let loginWindow = 0

  async function signIn(request, response) {
    const { email, password } = await readBody(request)
    if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 128) {
      throw new RequestError(400, 'Enter an email and password')
    }
    const now = Date.now()
    if (now >= loginWindow) {
      loginWindow = now + 60_000
      attemptsInWindow = 0
    }
    if (++attemptsInWindow > 30) throw new RequestError(429, 'Try again in a minute')
    const account = loginAccount.get(email.trim().toLowerCase())
    const candidate = passwordHash(password, account?.salt ?? 'axiom-team-missing-account')
    const valid = timingSafeEqual(candidate, account ? Buffer.from(account.password_hash, 'hex') : dummyHash)
    if (!account || !valid) throw new RequestError(401, 'Email or password is incorrect')
    const token = randomBytes(32).toString('base64url')
    database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
    database.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), account.id, now + 8 * 60 * 60_000)
    return json(response, 201, { token })
  }

  function authenticate(request) {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.authorization ?? '')?.[1]
    const account = token && sessionAccount.get(digest(token), Date.now())
    if (!account) throw new RequestError(401, 'Sign in to continue')
    return { account, token }
  }

  function handle(request, response, pathname, { account, token }) {
    const method = request.method
    if (method === 'DELETE' && pathname === '/api/team/sessions/current') {
      database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(digest(token))
      json(response, 200, { signedOut: true })
      return true
    }
    if (method === 'GET' && pathname === '/api/team/me') {
      json(response, 200, { account, workspaces: workspacesFor.all(account.id) })
      return true
    }
    return false
  }

  return { signIn, authenticate, handle }
}
