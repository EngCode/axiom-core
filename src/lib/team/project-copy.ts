/**======> Reference By Comment <======
 * ===> 01 - Personal to Team Copy Payload
 */

import { plainText, sanitizeSharedRichText } from '@/lib/rich-text'
import type { AppState, Project } from '@/lib/types'
import { callTeam, type Session } from './team-api'

//=====> Personal to Team Copy Payload <=====//

export const COPY_TASK_LIMIT = 200
type TeamIdentity = Pick<Session, 'account' | 'workspaces'>
type Credentials = Pick<Session, 'origin' | 'token'>

export async function projectCopyDestinations(connection: Credentials, signal: AbortSignal) {
  const identity = await callTeam<TeamIdentity>(connection.origin, '/me', { token: connection.token, signal })
  return identity.workspaces.filter(({ role }) => role === 'admin' || role === 'member')
}

export function projectCopyBrief(project: Project) {
  return plainText(sanitizeSharedRichText(project.description))
}

export function projectCopyTasks(state: AppState, projectId: string, selected: ReadonlySet<string>, includeDetails: boolean) {
  const tasks = state.issues.filter(({ id, projectId: owner }) => owner === projectId && selected.has(id))
  const refs = new Map(tasks.map(({ id }, index) => [id, index + 1]))
  return tasks.map((task, index) => {
    const extras = state.issueExtras[task.id]
    return {
      ref: index + 1,
      parentRef: extras?.parentId ? refs.get(extras.parentId) ?? null : null,
      title: task.title,
      description: includeDetails ? sanitizeSharedRichText(task.description) : '',
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      checklist: includeDetails ? extras?.checklist ?? [] : [],
    }
  })
}

export function copyProjectToTeam(connection: Credentials, workspaceId: string, payload: {
  operationId: string
  project: { name: string; description: string; targetDate: string | null }
  tasks: ReturnType<typeof projectCopyTasks>
}) {
  return callTeam<{ projectId: string; taskCount: number }>(connection.origin,
    `/workspaces/${encodeURIComponent(workspaceId)}/project-copies`,
    { token: connection.token, method: 'POST', body: payload })
}
