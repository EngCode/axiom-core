/**======> Reference By Comment <======
 * ===> 01 - Change Descriptions
 * ===> 02 - Record Workspace History
 */

import { PRIORITY_META, PROJECT_STATUS_META, STATUS_META } from '@/lib/meta'
import type { AppState, HistoryEntry, Issue, Project } from '@/lib/types'
import { uid } from '@/lib/utils'
import type { PersonalAction } from './personal-reducer'

const HISTORY_LIMIT = 500

//=====> Change Descriptions <=====//

function statusLabel(state: AppState, issue: Issue): string {
  const customId = state.issueExtras[issue.id]?.workflowStatusId
  return state.workflowStatuses?.find((status) => status.id === customId)?.label
    ?? STATUS_META[issue.status].label
}

function projectName(state: AppState, id: string | null): string {
  return state.projects.find((project) => project.id === id)?.name ?? 'Inbox'
}

function taskChanges(previous: AppState, next: AppState, before: Issue, after: Issue): string[] {
  const changes: string[] = []
  const oldStatus = statusLabel(previous, before)
  const newStatus = statusLabel(next, after)
  if (oldStatus !== newStatus) changes.push(`Status changed from ${oldStatus} to ${newStatus}`)
  if (before.title !== after.title) changes.push(`Title changed from “${before.title}”`)
  if (before.description !== after.description) changes.push('Description updated')
  if (before.priority !== after.priority) changes.push(`Priority changed to ${PRIORITY_META[after.priority].label}`)
  if (before.dueDate !== after.dueDate) changes.push(after.dueDate ? `Due date set to ${after.dueDate}` : 'Due date cleared')
  if (before.projectId !== after.projectId) changes.push(`Moved from ${projectName(previous, before.projectId)} to ${projectName(next, after.projectId)}`)
  if (JSON.stringify(before.labels) !== JSON.stringify(after.labels)) changes.push('Labels updated')

  const oldExtras = previous.issueExtras[before.id]
  const newExtras = next.issueExtras[after.id]
  if (oldExtras !== newExtras) {
    if (JSON.stringify(oldExtras?.checklist ?? []) !== JSON.stringify(newExtras?.checklist ?? [])) changes.push('Checklist updated')
    if (JSON.stringify(oldExtras?.attachments ?? []) !== JSON.stringify(newExtras?.attachments ?? [])) changes.push('Attachments updated')
    if ((oldExtras?.parentId ?? null) !== (newExtras?.parentId ?? null)) changes.push('Parent task changed')
  }
  return changes
}

function projectChanges(before: Project, after: Project): string[] {
  const changes: string[] = []
  if (before.name !== after.name) changes.push(`Renamed from “${before.name}”`)
  if (before.key !== after.key) changes.push(`Project key changed from ${before.key} to ${after.key}`)
  if (before.description !== after.description) changes.push('Project brief updated')
  if (before.status !== after.status) changes.push(`Status changed to ${PROJECT_STATUS_META[after.status].label}`)
  if (before.targetDate !== after.targetDate) changes.push(after.targetDate ? `Target date set to ${after.targetDate}` : 'Target date cleared')
  if (before.color !== after.color) changes.push('Project color updated')
  return changes
}

//=====> Record Workspace History <=====//

type HistoryDetails = Pick<HistoryEntry, 'projectIds' | 'taskId' | 'subject' | 'changes'>

function describeTask(previous: AppState, next: AppState, id: string): HistoryDetails | null {
  const before = previous.issues.find((issue) => issue.id === id)
  const after = next.issues.find((issue) => issue.id === id)
  const task = after ?? before
  if (!task) return null
  const projectIds = [...new Set([after?.projectId, before?.projectId].filter((id): id is string => !!id))]
  return {
    projectIds,
    taskId: id,
    subject: `${task.key} · ${task.title}`,
    changes: before && after ? taskChanges(previous, next, before, after) : [after ? 'Task created' : 'Task deleted'],
  }
}

function describeProject(previous: AppState, next: AppState, id: string): HistoryDetails | null {
  const before = previous.projects.find((project) => project.id === id)
  const after = next.projects.find((project) => project.id === id)
  const project = after ?? before
  if (!project) return null
  return {
    projectIds: [id],
    taskId: null,
    subject: project.name,
    changes: before && after ? projectChanges(before, after) : [after ? 'Project created' : 'Project deleted'],
  }
}

function describeMilestone(previous: AppState, next: AppState, id: string): HistoryDetails | null {
  const before = previous.milestones.find((entry) => entry.id === id)
  const after = next.milestones.find((entry) => entry.id === id)
  const milestone = after ?? before
  if (!milestone) return null
  const changes: string[] = []
  if (!before) changes.push('Milestone created')
  else if (!after) changes.push('Milestone deleted')
  else {
    if (before.status !== after.status) changes.push(after.status === 'done' ? 'Milestone completed' : 'Milestone reopened')
    if (before.title !== after.title) changes.push(`Renamed from “${before.title}”`)
    if (before.dueDate !== after.dueDate) changes.push(after.dueDate ? `Due date set to ${after.dueDate}` : 'Due date cleared')
    if (before.description !== after.description) changes.push('Description updated')
    if (before.issueIds.length !== after.issueIds.length || before.issueIds.some((issueId) => !after.issueIds.includes(issueId))) {
      changes.push('Linked work updated')
    }
  }
  return { projectIds: [milestone.projectId], taskId: null, subject: milestone.title, changes }
}

export function recordWorkspaceHistory(previous: AppState, next: AppState, action: PersonalAction): AppState {
  if (previous === next) return next
  let details: (HistoryDetails | null)[]
  switch (action.type) {
    case 'issue/add': details = [describeTask(previous, next, action.issue.id)]; break
    case 'issue/update':
    case 'issue/remove':
    case 'issue/reorder': details = [describeTask(previous, next, action.id)]; break
    case 'issueExtras/update': details = [describeTask(previous, next, action.issueId)]; break
    case 'milestone/add': details = [describeMilestone(previous, next, action.milestone.id)]; break
    case 'milestone/update':
    case 'milestone/delete':
    case 'milestone/toggle': details = [describeMilestone(previous, next, action.id)]; break
    case 'project/add': details = [describeProject(previous, next, action.project.id)]; break
    case 'project/update': details = [describeProject(previous, next, action.id)]; break
    case 'project/delete':
      details = [
        describeProject(previous, next, action.id),
        ...previous.issues.filter((issue) => issue.projectId === action.id)
          .map((issue) => describeTask(previous, next, issue.id)),
      ]
      break
    case 'workflow/remove':
    case 'workflow/save': {
      const id = action.type === 'workflow/save' ? action.definition.id : action.id
      details = Object.entries(previous.issueExtras)
        .filter(([, extras]) => extras.workflowStatusId === id)
        .map(([taskId]) => describeTask(previous, next, taskId))
      break
    }
    default: return next
  }
  const at = new Date().toISOString()
  const entries = details.flatMap((detail): HistoryEntry[] => detail?.changes.length
    ? [{ ...detail, id: uid(), at, source: 'desktop' }]
    : [])
  return entries.length ? { ...next, history: [...entries, ...next.history].slice(0, HISTORY_LIMIT) } : next
}
