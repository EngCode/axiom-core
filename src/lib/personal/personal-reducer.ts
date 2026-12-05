/**======> Reference By Comment <======
 * ===> 01 - Action Model
 * ===> 02 - Reducer
 */

import { personalWorkflowStatuses } from './workflow-order'
import { normalizeAppearance, normalizeBackground } from '@/lib/appearance'
import { normalizeIdentity } from '@/lib/identity'
import { recordWorkspaceHistory } from './workspace-history'
import { loadPersonalState } from './personal-snapshot'
import type {
  AppState,
  BackgroundSettings,
  FolderRecord,
  IssueExtras,
  DocumentRecord,
  Milestone,
  Identity,
  ProjectDeleteOptions,
  Issue,
  Note,
  Project,
  Status,
  Theme,
  TimeEntry,
  WorkflowStatus,
} from '@/lib/types'
import { uid } from '@/lib/utils'

//=====> Action Model <=====//

export type PersonalAction =
  | { type: 'issue/add'; issue: Issue; workflowStatusId?: string }
  | { type: 'issue/update'; id: string; patch: Partial<Issue>; workflowStatusId?: string | null }
  | { type: 'workflow/reorder'; id: string; targetId: string }
  | { type: 'workflow/save'; definition: WorkflowStatus }
  | { type: 'workflow/remove'; id: string }
  | { type: 'issue/remove'; id: string }
  | { type: 'note/add'; note: Note }
  | { type: 'note/update'; id: string; patch: Partial<Note> }
  | { type: 'note/remove'; id: string }
  | { type: 'project/add'; project: Project }
  | { type: 'project/update'; id: string; patch: Partial<Project> }
  | { type: 'project/delete'; id: string; options: ProjectDeleteOptions }
  | { type: 'project/reorder'; id: string; beforeId: string | null }
  | { type: 'issue/reorder'; id: string; beforeId: string | null; status?: Status }
  | { type: 'issueExtras/update'; issueId: string; patch: Partial<IssueExtras> }
  | { type: 'taskLink/set'; key: string; issueId: string | null }
  | { type: 'theme/set'; theme: Theme }
  | { type: 'sidebar/toggle' }
  | { type: 'state/reset' }
  | { type: 'state/replace'; state: AppState }
  | { type: 'identity/update'; patch: Partial<Identity> }
  | { type: 'appearance/background'; patch: Partial<BackgroundSettings> }
  | { type: 'appearance/pageBackground'; path: string; patch: Partial<BackgroundSettings> | null }
  | { type: 'document/add'; document: DocumentRecord }
  | { type: 'document/update'; id: string; patch: Partial<DocumentRecord> }
  | { type: 'document/delete'; id: string }
  | { type: 'document/pin'; id: string }
  | { type: 'milestone/add'; milestone: Milestone }
  | { type: 'milestone/update'; id: string; patch: Partial<Milestone> }
  | { type: 'milestone/delete'; id: string }
  | { type: 'milestone/toggle'; id: string }
  | { type: 'folder/add'; folder: FolderRecord }
  | { type: 'folder/update'; id: string; patch: Partial<FolderRecord> }
  | { type: 'folder/remove'; id: string }
  | { type: 'noteFolder/set'; noteId: string; folderId: string | null }
  | { type: 'time/add'; entry: TimeEntry }
  | { type: 'time/update'; id: string; patch: Partial<TimeEntry> }
  | { type: 'time/remove'; id: string }

function withActivity(
  state: AppState,
  message: string,
  kind: AppState['activity'][number]['kind'],
): AppState {
  const entry = { id: uid(), kind, message, at: new Date().toISOString() }
  return { ...state, activity: [entry, ...state.activity].slice(0, 60) }
}

//=====> Reducer <=====//

function moveBefore<T extends { id: string }>(items: T[], id: string, beforeId: string | null): T[] {
  //===> Guard Clause: Nothing To Move <===//
  const current = items.findIndex((item) => item.id === id)
  if (current < 0) return items

  //===> Detach & Reinsert <===//
  const moved = items[current]
  const rest = items.filter((item) => item.id !== id)
  if (!beforeId) return [...rest, moved]

  const target = rest.findIndex((item) => item.id === beforeId)
  if (target < 0) return [...rest, moved]

  return [...rest.slice(0, target), moved, ...rest.slice(target)]
}
export function personalReducer(state: AppState, action: PersonalAction): AppState {
  return recordWorkspaceHistory(state, reducePersonalState(state, action), action)
}

function advanceDate(iso: string, rule: 'daily' | 'weekly' | 'monthly'): string {
  const date = new Date(iso + 'T00:00:00')
  if (Number.isNaN(date.getTime())) return iso
  if (rule === 'daily') date.setDate(date.getDate() + 1)
  else if (rule === 'weekly') date.setDate(date.getDate() + 7)
  else if (rule === 'monthly') date.setMonth(date.getMonth() + 1)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function reducePersonalState(state: AppState, action: PersonalAction): AppState {
  switch (action.type) {
    case 'issue/add': {
      const next = state.counters.issue + 1
      const project = state.projects.find((candidate) => candidate.id === action.issue.projectId)
      const key = `${project?.key ?? 'TASK'}-${next}`
      const issue: Issue = { ...action.issue, key }
      const workflow = state.workflowStatuses?.find((definition) =>
        definition.id === action.workflowStatusId && definition.role === issue.status
      )
      return withActivity(
        {
          ...state,
          issues: [issue, ...state.issues],
          issueExtras: workflow ? {
            ...state.issueExtras,
            [issue.id]: { checklist: [], attachments: [], parentId: null, blockedBy: [], workflowStatusId: workflow.id },
          } : state.issueExtras,
          counters: { ...state.counters, issue: next },
        },
        `Created ${key} · ${issue.title}`,
        'issue',
      )
    }

    case 'workflow/reorder': {
      const order = personalWorkflowStatuses(state).map(({ id }) => id)
      const from = order.indexOf(action.id)
      const to = order.indexOf(action.targetId)
      if (from < 0 || to < 0 || from === to) return state
      order.splice(from, 1)
      order.splice(to, 0, action.id)
      return { ...state, workflowStatusOrder: order }
    }

    case 'workflow/save': {
      const definitions = state.workflowStatuses ?? []
      const exists = definitions.some((definition) => definition.id === action.definition.id)
      return {
        ...state,
        workflowStatuses: exists
          ? definitions.map((definition) => definition.id === action.definition.id ? action.definition : definition)
          : [...definitions, action.definition],
      }
    }

    case 'workflow/remove': {
      const definitions = state.workflowStatuses ?? []
      if (!definitions.some((definition) => definition.id === action.id)) return state
      const issueExtras = { ...state.issueExtras }
      for (const [issueId, extras] of Object.entries(issueExtras)) {
        if (extras.workflowStatusId === action.id) {
          issueExtras[issueId] = { ...extras, workflowStatusId: null }
        }
      }
      return {
        ...state,
        workflowStatuses: definitions.filter((definition) => definition.id !== action.id),
        workflowStatusOrder: state.workflowStatusOrder?.filter((id) => id !== action.id),
        issueExtras,
      }
    }

    case 'issue/update': {
      const current = state.issues.find((issue) => issue.id === action.id)
      if (!current) return state
      const patch: Partial<Issue> = { ...action.patch, updatedAt: new Date().toISOString() }
      if (patch.status) {
        patch.completedAt =
          patch.status === 'done' ? (current.completedAt ?? new Date().toISOString()) : null
      }
      const nextIssue: Issue = { ...current, ...patch }
      let nextState: AppState = {
        ...state,
        issues: state.issues.map((issue) => (issue.id === action.id ? nextIssue : issue)),
      }
      const recurrence = current.recurrence
      if (patch.status === 'done' && current.status !== 'done' && recurrence && recurrence !== 'none') {
        const nextCounter = state.counters.issue + 1
        const project = state.projects.find((candidate) => candidate.id === current.projectId)
        const newKey = `${project?.key ?? 'TASK'}-${nextCounter}`
        const nextDue = current.dueDate ? advanceDate(current.dueDate, recurrence) : null
        const spawned: Issue = {
          ...current,
          id: uid(),
          key: newKey,
          status: 'todo',
          completedAt: null,
          dueDate: nextDue,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          recurrence,
        }
        nextState = {
          ...nextState,
          issues: [spawned, ...nextState.issues],
          counters: { ...nextState.counters, issue: nextCounter },
        }
      }
      if (action.workflowStatusId !== undefined || (patch.status && patch.status !== current.status)) {
        const extras = state.issueExtras[current.id]
        if (extras || action.workflowStatusId) {
          nextState.issueExtras = {
            ...state.issueExtras,
            [current.id]: {
              ...(extras ?? { checklist: [], attachments: [], parentId: null, blockedBy: [] }),
              workflowStatusId: action.workflowStatusId ?? null,
            },
          }
        }
      }
      if (patch.status && patch.status !== current.status) {
        const message =
          patch.status === 'done'
            ? `Completed ${current.key} · ${current.title}`
            : `Moved ${current.key} to ${patch.status.replace('_', ' ')}`
        return withActivity(nextState, message, 'issue')
      }
      return nextState
    }

    case 'issue/remove': {
      const current = state.issues.find((issue) => issue.id === action.id)
      if (!current) return state
      return withActivity(
        {
          ...state,
          issues: state.issues.filter((issue) => issue.id !== action.id),
          timeEntries: state.timeEntries.filter((entry) => entry.taskId !== action.id),
        },
        `Deleted ${current.key} · ${current.title}`,
        'issue',
      )
    }

    case 'note/add': {
      return withActivity(
        { ...state, notes: [action.note, ...state.notes] },
        `Created note · ${action.note.title}`,
        'note',
      )
    }

    case 'note/update': {
      return {
        ...state,
        notes: state.notes.map((note) =>
          note.id === action.id
            ? { ...note, ...action.patch, updatedAt: new Date().toISOString() }
            : note,
        ),
      }
    }

    case 'note/remove': {
      const current = state.notes.find((note) => note.id === action.id)
      if (!current) return state
      return withActivity(
        { ...state, notes: state.notes.filter((note) => note.id !== action.id) },
        `Deleted note · ${current.title}`,
        'note',
      )
    }

    case 'project/add': {
      return withActivity(
        { ...state, projects: [...state.projects, action.project] },
        `Created project · ${action.project.name}`,
        'project',
      )
    }

    case 'project/update': {
      return {
        ...state,
        projects: state.projects.map((project) =>
          project.id === action.id ? { ...project, ...action.patch } : project,
        ),
      }
    }

    case 'project/delete': {
      const project = state.projects.find((candidate) => candidate.id === action.id)
      if (!project) return state

      const cascade = action.options.mode === 'delete'
      const target = action.options.mode === 'move' ? (action.options.targetProjectId ?? null) : null

      return withActivity(
        {
          ...state,
          projects: state.projects.filter((candidate) => candidate.id !== action.id),
          issues: cascade
            ? state.issues.filter((issue) => issue.projectId !== action.id)
            : state.issues.map((issue) =>
                issue.projectId === action.id ? { ...issue, projectId: target } : issue,
              ),
          notes: cascade
            ? state.notes.filter((note) => note.projectId !== action.id)
            : state.notes.map((note) =>
                note.projectId === action.id ? { ...note, projectId: target } : note,
              ),
          timeEntries: cascade
            ? state.timeEntries.filter((entry) => entry.projectId !== action.id)
            : state.timeEntries.map((entry) =>
                entry.projectId === action.id ? { ...entry, projectId: target } : entry,
              ),
        },
        `Deleted project · ${project.name}`,
        'project',
      )
    }

    case 'project/reorder': {
      return { ...state, projects: moveBefore(state.projects, action.id, action.beforeId) }
    }

    case 'issue/reorder': {
      const issue = state.issues.find((candidate) => candidate.id === action.id)
      if (!issue) return state

      const nextStatus = action.status ?? issue.status
      const moved = moveBefore(state.issues, action.id, action.beforeId).map((candidate) =>
        candidate.id === action.id
          ? {
              ...candidate,
              status: nextStatus,
              completedAt: nextStatus === issue.status
                ? candidate.completedAt
                : nextStatus === 'done' ? new Date().toISOString() : null,
              updatedAt:
                nextStatus === issue.status ? candidate.updatedAt : new Date().toISOString(),
            }
          : candidate,
      )

      return { ...state, issues: moved }
    }

    case 'appearance/pageBackground': {
      const pages = { ...state.appearance.pageBackgrounds }
      if (action.patch === null) {
        delete pages[action.path]
      } else {
        pages[action.path] = normalizeBackground({
          ...state.appearance.background,
          ...pages[action.path],
          ...action.patch,
        })
      }

      return {
        ...state,
        appearance: normalizeAppearance({ ...state.appearance, pageBackgrounds: pages }),
      }
    }
    case 'document/add':
      return { ...state, documents: [action.document, ...state.documents] }

    case 'document/update':
      return {
        ...state,
        documents: state.documents.map((document) =>
          document.id === action.id
            ? { ...document, ...action.patch, updatedAt: new Date().toISOString() }
            : document,
        ),
      }

    case 'document/delete':
      return { ...state, documents: state.documents.filter((document) => document.id !== action.id) }

    case 'document/pin':
      return {
        ...state,
        documents: state.documents.map((document) =>
          document.id === action.id
            ? { ...document, pinned: !document.pinned, updatedAt: new Date().toISOString() }
            : document,
        ),
      }

    case 'milestone/add':
      return { ...state, milestones: [action.milestone, ...state.milestones] }

    case 'milestone/update':
      return {
        ...state,
        milestones: state.milestones.map((milestone) =>
          milestone.id === action.id ? { ...milestone, ...action.patch } : milestone,
        ),
      }

    case 'milestone/delete':
      return {
        ...state,
        milestones: state.milestones.filter((milestone) => milestone.id !== action.id),
      }

    case 'milestone/toggle':
      return {
        ...state,
        milestones: state.milestones.map((milestone) =>
          milestone.id === action.id
            ? { ...milestone, status: milestone.status === 'done' ? 'open' : 'done' }
            : milestone,
        ),
      }
    case 'issueExtras/update': {
      const current = state.issueExtras[action.issueId] ?? {
        checklist: [],
        attachments: [],
        parentId: null,
      }
      return {
        ...state,
        issueExtras: {
          ...state.issueExtras,
          [action.issueId]: { ...current, ...action.patch },
        },
      }
    }

    case 'taskLink/set': {
      const links = { ...state.taskLinks }
      if (action.issueId) links[action.key] = action.issueId
      else delete links[action.key]
      return { ...state, taskLinks: links }
    }
    case 'folder/add':
      return { ...state, folders: [...state.folders, action.folder] }

    case 'folder/update':
      return {
        ...state,
        folders: state.folders.map((folder) =>
          folder.id === action.id ? { ...folder, ...action.patch } : folder,
        ),
      }

    case 'folder/remove': {
      const folder = state.folders.find((candidate) => candidate.id === action.id)
      if (!folder) return state
      const parentId = folder.parentId
      const noteFolders = { ...state.noteFolders }
      for (const [noteId, folderId] of Object.entries(noteFolders)) {
        if (folderId !== action.id) continue
        if (parentId) noteFolders[noteId] = parentId
        else delete noteFolders[noteId]
      }
      return {
        ...state,
        folders: state.folders
          .filter((candidate) => candidate.id !== action.id)
          .map((candidate) =>
            candidate.parentId === action.id ? { ...candidate, parentId } : candidate,
          ),
        documents: state.documents.map((document) =>
          document.folderId === action.id ? { ...document, folderId: parentId } : document,
        ),
        noteFolders,
      }
    }

    case 'noteFolder/set': {
      const noteFolders = { ...state.noteFolders }
      if (action.folderId) noteFolders[action.noteId] = action.folderId
      else delete noteFolders[action.noteId]
      return { ...state, noteFolders }
    }
    case 'time/add':
      return { ...state, timeEntries: [action.entry, ...state.timeEntries] }

    case 'time/update':
      return {
        ...state,
        timeEntries: state.timeEntries.map((entry) =>
          entry.id === action.id ? { ...entry, ...action.patch } : entry,
        ),
      }

    case 'time/remove':
      return { ...state, timeEntries: state.timeEntries.filter((entry) => entry.id !== action.id) }
    case 'theme/set':
      return { ...state, theme: action.theme }

    case 'sidebar/toggle':
      return { ...state, sidebarCollapsed: !state.sidebarCollapsed }

    case 'state/reset':
      return loadPersonalState(true)

    case 'state/replace':
      return action.state

    case 'identity/update':
      return { ...state, identity: normalizeIdentity({ ...state.identity, ...action.patch }) }

    case 'appearance/background':
      return {
        ...state,
        appearance: normalizeAppearance({
          background: { ...state.appearance.background, ...action.patch },
        }),
      }
    default:
      return state
  }
}
