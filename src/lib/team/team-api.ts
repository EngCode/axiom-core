/**======> Reference By Comment <======
 * ===> 01 - Team API Models
 * ===> 02 - Session & Transport
 */

//=====> Team API Models <=====//

import type { Priority } from '@/lib/types'

export type Role = 'admin' | 'member' | 'viewer'
type Account = { id: string; name: string; email: string }
type Workspace = { id: string; name: string; role: Role }
export type TeamProject = {
  id: string
  name: string
  description: string
  targetDate: string | null
  revision: number
  createdBy: string
  taskCount: number
  doneCount: number
}
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type Task = {
  id: string
  projectId: string
  title: string
  description: string
  priority: Priority
  dueDate: string | null
  status: TaskStatus
  assigneeId: string | null
  updatedBy: string
  revision: number
}
export type Member = Account & { role: Role }
export type TeamData = { role: Role; projects: TeamProject[]; members: Member[]; taskProjectId: string | null; taskScope: 'project' | 'workspace' | null; tasks: Task[]; people: Pick<Account, 'id' | 'name'>[] }
export type Session = { origin: string; token: string; account: Account; workspaces: Workspace[] }


//=====> Session & Transport <=====//

const SESSION_KEY = 'axiom.team.session.v1'
export const PILOT_ORIGIN = 'http://127.0.0.1:47616'

export class TeamError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export function serverOrigin(input: string) {
  const url = new URL(input.trim())
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (!['http:', 'https:'].includes(url.protocol) || (url.protocol !== 'https:' && !loopback) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Enter a server URL such as http://127.0.0.1:47616 or https://team.example.com')
  }
  return url.origin
}

export function savedSession(): { origin: string; token: string } | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(parsed.token)) return null
    return { origin: serverOrigin(parsed.origin), token: parsed.token }
  } catch {
    return null
  }
}

export function rememberSession(session: { origin: string; token: string } | null) {
  try {
    if (session) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ origin: session.origin, token: session.token }))
    else window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Sign-in still works for the current page when browser storage is blocked.
  }
}

export async function callTeam<T>(
  origin: string, path: string, options: { token?: string; method?: string; body?: object; signal?: AbortSignal } = {},
): Promise<T> {
  const { token, method, body, signal } = options
  const headers = new Headers()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${origin}/api/team${path}`, {
    headers, method, signal, credentials: 'omit', redirect: 'error',
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new TeamError(response.status, data?.error ?? 'The team server rejected the request')
  if (!data) throw new Error('This address did not return an Axiom Team response')
  return data as T
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong'
}
