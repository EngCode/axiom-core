/**======> Reference By Comment <======
 * ===> 01 - Team API Models
 * ===> 02 - Session & Transport
 */

//=====> Team API Models <=====//

import type { ChecklistItem, HistoryEntry, Priority, ProjectColor, ProjectStatus, Status, WorkflowStatus } from '@/lib/types'
import type { TaskBoardSort } from '@/lib/derive'

export type Role = 'admin' | 'member' | 'viewer'
type Account = { id: string; name: string; email: string }
type Workspace = { id: string; name: string; role: Role }
export type TeamProject = {
  id: string
  name: string
  description: string
  targetDate: string | null
  color: ProjectColor
  status: ProjectStatus
  revision: number
  createdBy: string
  taskCount: number
  doneCount: number
}
export type TaskStatus = Status
export type Task = {
  id: string
  key: string
  projectId: string
  title: string
  description: string
  priority: Priority
  dueDate: string | null
  status: TaskStatus
  workflowStatusId?: string | null
  parentId?: string | null
  blockedBy?: string[]
  checklist?: ChecklistItem[]
  labels: string[]
  assigneeId: string | null
  updatedBy: string
  updatedAt: string
  revision: number
}
export type TeamMilestone = {
  id: string
  title: string
  dueDate: string | null
  status: 'open' | 'done'
  revision: number
  taskIds: string[]
}
export type TeamTaskDetails = {
  comments: { id: string; author: string; at: string; body: string }[]
  attachments: { id: string; name: string; size: number; at: string }[]
  links: { id: string; kind: 'notes' | 'documents'; title: string }[]
}
export type TeamActivity = HistoryEntry & { actor: string }
export type Member = Account & { role: Role }
type TeamCalendarMilestone = Pick<TeamMilestone, 'id' | 'title' | 'dueDate' | 'status'> & { projectId: string }
export type SavedViewFilters = {
  status: string
  project: string
  query: string
  priority: string
  view: 'list' | 'board' | 'triage'
  sort: TaskBoardSort
}
export type SavedView = { id: string; name: string; createdBy: string; filters: SavedViewFilters }
export type TeamData = { calendarMilestones?: TeamCalendarMilestone[]; role: Role; workflowStatuses?: WorkflowStatus[]; projects: TeamProject[]; members: Member[]; taskProjectId: string | null; taskScope: 'project' | 'workspace' | null; tasks: Task[]; people: Pick<Account, 'id' | 'name'>[]; savedViews: SavedView[] }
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

async function requestTeam(
  origin: string, path: string, options: { token?: string; method?: string; body?: object; signal?: AbortSignal } = {},
) {
  const { token, method, body, signal } = options
  const headers = new Headers()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${origin}/api/team${path}`, {
    headers, method, signal, credentials: 'omit', redirect: 'error',
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new TeamError(response.status, data?.error ?? 'The team server rejected the request')
  }
  return response
}

export async function callTeam<T>(origin: string, path: string, options?: Parameters<typeof requestTeam>[2]): Promise<T> {
  const response = await requestTeam(origin, path, options)
  const data = await response.json().catch(() => null)
  if (!data) throw new Error('This address did not return an Axiom Team response')
  return data as T
}

export async function downloadTeamFile(session: Session, path: string, name: string) {
  const response = await requestTeam(session.origin, path, { token: session.token })
  const url = URL.createObjectURL(await response.blob())
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 3000)
  }
}

export function teamFileData(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read this file'))
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1])
    reader.readAsDataURL(file)
  })
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong'
}
