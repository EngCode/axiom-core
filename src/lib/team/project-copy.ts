/**======> Reference By Comment <======
 * ===> 01 - Personal to Team Copy Payload
 */

import { readAttachmentForCopy } from '@/lib/attachments'
import { plainText, sanitizeSharedRichText } from '@/lib/rich-text'
import type { AppState, Project } from '@/lib/types'
import { callTeam, teamFileData, type Session } from './team-api'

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

export const COPY_ATTACHMENT_LIMIT = 8 * 1024 * 1024
export type CopyGroup = 'notes' | 'documents' | 'milestones' | 'attachments'

export function projectCopyContent(state: AppState, projectId: string, selectedTasks: ReadonlySet<string>) {
  return {
    notes: state.notes.filter((item) => item.projectId === projectId),
    documents: state.documents.filter((item) => item.projectId === projectId),
    milestones: state.milestones.filter((item) => item.projectId === projectId),
    attachments: state.issues.filter((item) => item.projectId === projectId && selectedTasks.has(item.id))
      .flatMap((task) => (state.issueExtras[task.id]?.attachments ?? []).map((file) => ({
        ...file, taskId: task.id, taskTitle: task.title,
      }))),
  }
}

type CopyContent = ReturnType<typeof projectCopyContent>

export async function buildCopyContent(state: AppState, content: CopyContent, selected: Record<CopyGroup, ReadonlySet<string>>,
  projectId: string, selectedTasks: ReadonlySet<string>) {
  const taskIds = new Map(state.issues.filter((item) => item.projectId === projectId && selectedTasks.has(item.id))
    .map(({ id }, index) => [id, index + 1]))
  const notes = content.notes.filter(({ id }) => selected.notes.has(id)).map((note, index) => ({
    ref: index + 1, parentRef: null, title: note.title, content: sanitizeSharedRichText(note.content),
    tags: note.tags, pinned: note.pinned, taskRef: taskIds.get(state.taskLinks['note:' + note.id]) ?? null,
  }))
  const documents = content.documents.filter(({ id }) => selected.documents.has(id))
  const documentIds = new Map(documents.map(({ id }, index) => [id, index + 1]))
  const milestones = content.milestones.filter(({ id }) => selected.milestones.has(id)).map((item) => ({
    title: item.title, status: item.status, dueDate: item.dueDate, taskRefs: item.issueIds.flatMap((id) => taskIds.get(id) ?? []),
  }))
  const attachments = []
  let total = 0
  for (const file of content.attachments.filter(({ id }) => selected.attachments.has(id))) {
    const bytes = await readAttachmentForCopy(file.path)
    total += bytes.byteLength
    if (total > COPY_ATTACHMENT_LIMIT) throw new Error('Choose up to 8 MiB of attachments per copy')
    const data = await teamFileData(new Blob([bytes]))
    attachments.push({ name: file.name, taskRef: taskIds.get(file.taskId), data })
  }
  return {
    notes, milestones, attachments,
    documents: documents.map((doc, index) => ({
      ref: index + 1, parentRef: doc.parentId ? documentIds.get(doc.parentId) ?? null : null, title: doc.title,
      content: sanitizeSharedRichText(doc.content), tags: [], pinned: doc.pinned,
      taskRef: taskIds.get(state.taskLinks['doc:' + doc.id]) ?? null,
    })),
  }
}

export function copyProjectToTeam(connection: Credentials, workspaceId: string, payload: {
  operationId: string
  project: { name: string; description: string; targetDate: string | null }
  tasks: ReturnType<typeof projectCopyTasks>
} & Awaited<ReturnType<typeof buildCopyContent>>) {
  return callTeam<{ projectId: string; taskCount: number }>(connection.origin,
    `/workspaces/${encodeURIComponent(workspaceId)}/project-copies`,
    { token: connection.token, method: 'POST', body: payload })
}
