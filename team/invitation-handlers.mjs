/**======> Reference By Comment <======
 * ===> 01 - Invitation Records
 * ===> 02 - Invitation Routes
 */

import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { inTeamTransaction } from './db.mjs'
import { passwordHash } from './session-handlers.mjs'
import { RequestError, json, readBody } from './http.mjs'

//=====> Invitation Records <=====//

const WEEK = 7 * 24 * 60 * 60_000
const ROLES = ['admin', 'member', 'viewer']
const tokenHash = (token) => createHash('sha256').update(token).digest('hex')

export function issueInvitation(database, workspace, input, publicOrigin) {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !ROLES.includes(input.role)) {
    throw new RequestError(400, 'Choose a valid email and role')
  }
  const token = randomBytes(32).toString('base64url')
  const id = randomUUID()
  const expiresAt = Date.now() + WEEK
  database.prepare('DELETE FROM team_invitations WHERE workspace_id = ? AND (email = ? OR expires_at <= ?)').run(workspace, email, Date.now())
  database.prepare('INSERT INTO team_invitations (id, token_hash, workspace_id, email, role, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, tokenHash(token), workspace, email, input.role, expiresAt)
  return { id, email, role: input.role, expiresAt, url: publicOrigin + '/team#invite=' + token }
}

function accept(database, body) {
  const { token, password } = body
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) ||
      typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new RequestError(400, 'Use an invitation and a password of 12 to 128 characters')
  }
  return inTeamTransaction(database, () => {
    const invite = database.prepare('SELECT * FROM team_invitations WHERE token_hash = ? AND expires_at > ?')
      .get(tokenHash(token), Date.now())
    if (!invite) throw new RequestError(404, 'Invitation expired, was revoked, or was already used')
    let account = database.prepare('SELECT id, salt, password_hash FROM accounts WHERE email = ?').get(invite.email)
    if (account) {
      const expected = Buffer.from(account.password_hash, 'hex')
      if (!timingSafeEqual(expected, passwordHash(password, account.salt))) throw new RequestError(401, 'Use your existing account password')
    } else {
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      if (!name || name.length > 100) throw new RequestError(400, 'Enter a name of up to 100 characters')
      const id = randomUUID()
      const salt = randomBytes(16).toString('hex')
      database.prepare('INSERT INTO accounts (id, email, name, salt, password_hash) VALUES (?, ?, ?, ?, ?)')
        .run(id, invite.email, name, salt, passwordHash(password, salt).toString('hex'))
      account = { id }
    }
    const existing = database.prepare('SELECT role FROM memberships WHERE workspace_id = ? AND account_id = ?')
      .get(invite.workspace_id, account.id)
    if (existing) throw new RequestError(409, 'This account already belongs to the workspace')
    database.prepare('INSERT INTO memberships VALUES (?, ?, ?)').run(invite.workspace_id, account.id, invite.role)
    database.prepare('DELETE FROM team_invitations WHERE id = ?').run(invite.id)
    return { email: invite.email }
  })
}

//=====> Invitation Routes <=====//

export function createInvitationHandlers(database, { membershipFor }, publicOrigin) {
  let attempts = 0
  let windowEnds = 0
  async function acceptInvite(request, response) {
    const body = await readBody(request)
    const now = Date.now()
    if (now >= windowEnds) {
      attempts = 0
      windowEnds = now + 60_000
    }
    if (++attempts > 30) throw new RequestError(429, 'Try again in a minute')
    json(response, 201, accept(database, body))
  }

  function requireAdmin(workspace, accountId) {
    if (membershipFor.get(workspace, accountId)?.role !== 'admin') throw new RequestError(403, 'Only admins can manage invitations')
  }

  async function handle(request, response, pathname, account) {
    const route = /^\/api\/team\/workspaces\/([\w-]+)\/invitations(?:\/([\w-]+))?$/.exec(pathname)
    if (!route) return false
    const [, workspace, id] = route
    requireAdmin(workspace, account.id)
    if (request.method === 'GET' && !id) {
      const rows = database.prepare('SELECT id, email, role, expires_at AS expiresAt FROM team_invitations WHERE workspace_id = ? AND expires_at > ? ORDER BY email')
        .all(workspace, Date.now())
      json(response, 200, rows)
    } else if (request.method === 'POST' && !id) {
      const body = await readBody(request)
      requireAdmin(workspace, account.id)
      json(response, 201, inTeamTransaction(database, () => issueInvitation(database, workspace, body, publicOrigin)))
    } else if (request.method === 'DELETE' && id) {
      const { changes } = database.prepare('DELETE FROM team_invitations WHERE workspace_id = ? AND id = ?').run(workspace, id)
      if (!changes) throw new RequestError(404, 'Invitation not found')
      json(response, 200, { revoked: true })
    } else throw new RequestError(404, 'Route not found')
    return true
  }

  return { acceptInvite, handle }
}
