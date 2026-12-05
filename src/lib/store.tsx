/**======> Reference By Comment <======
 * ===> 01 - Context & Provider
 * ===> 02 - App Hook
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react'

import { invoke } from '@tauri-apps/api/core'
import { personalReducer } from '@/lib/personal/personal-reducer'
import { loadPersonalState } from '@/lib/personal/personal-snapshot'
import { themeMeta } from './themes/registry'
import { themeVariables } from './themes/custom-themes'
import { useCustomThemes } from './themes/use-custom-themes'
import { usePersonalPersistence } from '@/lib/personal/use-personal-persistence'
import { setWindowTitle } from './window'
import { isTauri } from './tauri'
import type {
  AppState,
  BackgroundSettings,
  Attachment,
  FolderKind,
  FolderRecord,
  IssueExtras,
  DocumentRecord,
  Milestone,
  Identity,
  ProjectDeleteOptions,
  Issue,
  IssueInput,
  Note,
  NoteInput,
  Project,
  ProjectInput,
  Status,
  Theme,
  WorkflowStatus,
} from './types'
import { localISODate, projectKeyFromName, uid } from './utils'
import { DEFAULT_CURRENCY } from './meta'

//=====> Context & Provider <=====//

type MilestoneInput = Pick<Milestone, 'projectId' | 'title'> &
  Partial<Pick<Milestone, 'description' | 'dueDate' | 'status' | 'issueIds'>>

interface AppContextValue {
  state: AppState
  addIssue: (input: IssueInput, workflowStatusId?: string) => string
  updateIssue: (id: string, patch: Partial<Issue>, workflowStatusId?: string | null) => void
  reorderWorkflowStatus: (id: string, targetId: string) => void
  saveWorkflowStatus: (definition: WorkflowStatus) => void
  removeWorkflowStatus: (id: string) => void
  updateIssueExtras: (issueId: string, patch: Partial<IssueExtras>) => void
  addChecklistItem: (issueId: string, text: string) => void
  toggleChecklistItem: (issueId: string, itemId: string) => void
  removeChecklistItem: (issueId: string, itemId: string) => void
  addAttachment: (issueId: string, attachment: Attachment) => void
  removeAttachment: (issueId: string, attachmentId: string) => void
  addSubtask: (parentId: string, title: string) => string
  linkTask: (key: string, issueId: string | null) => void
  deleteIssue: (id: string) => void
  toggleIssueDone: (id: string) => void
  setIssueStatus: (id: string, status: Status) => void
  addNote: (input?: NoteInput) => string
  updateNote: (id: string, patch: Partial<Note>) => void
  deleteNote: (id: string) => void
  toggleNotePin: (id: string) => void
  addDocument: (input?: {
    title?: string
    projectId?: string | null
    folderId?: string | null
    parentId?: string | null
  }) => string
  updateDocument: (id: string, patch: Partial<DocumentRecord>) => void
  deleteDocument: (id: string) => void
  toggleDocumentPin: (id: string) => void
  addFolder: (kind: FolderKind, name: string, parentId?: string | null) => string
  updateFolder: (id: string, patch: Partial<FolderRecord>) => void
  deleteFolder: (id: string) => void
  setNoteFolder: (noteId: string, folderId: string | null) => void
  addMilestone: (input: MilestoneInput) => string
  updateMilestone: (id: string, patch: Partial<Milestone>) => void
  deleteMilestone: (id: string) => void
  toggleMilestone: (id: string) => void
  addProject: (input: ProjectInput) => void
  updateProject: (id: string, patch: Partial<Project>) => void
  deleteProject: (id: string, options: ProjectDeleteOptions) => void
  reorderProjects: (id: string, beforeId: string | null) => void
  reorderIssues: (id: string, beforeId: string | null, status?: Status) => void
  updateIdentity: (patch: Partial<Identity>) => void
  updateBackground: (patch: Partial<BackgroundSettings>) => void
  updatePageBackground: (path: string, patch: Partial<BackgroundSettings> | null) => void
  startTimer: (input: { taskId?: string | null; projectId?: string | null; description?: string }) => string
  stopTimer: (id: string, description?: string) => void
  addTimeEntry: (input: {
    taskId?: string | null
    projectId?: string | null
    description: string
    startedAt: string
    endedAt?: string | null
  }) => string
  deleteTimeEntry: (id: string) => void
  setTheme: (theme: Theme) => void
  customThemes: ReturnType<typeof useCustomThemes>
  toggleSidebar: () => void
  resetData: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(personalReducer, undefined, () => loadPersonalState())
  const customThemes = useCustomThemes()
  const { active: customTheme, select: selectCustomTheme } = customThemes
  usePersonalPersistence(state, dispatch)

  useLayoutEffect(() => {
    const meta = themeMeta(customTheme?.base ?? state.theme)
    const root = document.documentElement
    root.dataset.theme = meta.id
    root.classList.toggle('dark', meta.mode === 'dark')
    const palette = customTheme ? Object.entries(themeVariables(customTheme)) : []
    for (const [token, value] of palette) root.style.setProperty(token, value)
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (favicon) {
      favicon.type = 'image/webp'
      favicon.href = `/brand/axiom-${meta.id}.webp`
    }
    return () => {
      for (const [token] of palette) root.style.removeProperty(token)
    }
  }, [customTheme, state.theme])

  useEffect(() => {
    const { appName, workspaceName } = state.identity
    document.title = `${appName} — ${workspaceName} workspace`
    void setWindowTitle(appName)
    if (isTauri()) {
      void invoke('sync_tray', { appName }).catch(() => {
        /* the tray may not exist in browser mode */
      })
    }
  }, [state.identity])

  const addIssue = useCallback((input: IssueInput, workflowStatusId?: string) => {
    const status = input.status ?? 'todo'
    const now = new Date().toISOString()
    const id = uid()
    dispatch({
      type: 'issue/add',
      workflowStatusId,
      issue: {
        id,
        key: '',
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        status,
        priority: input.priority ?? 'none',
        projectId: input.projectId ?? null,
        labels: input.labels ?? [],
        dueDate: input.dueDate ?? null,
        recurrence: input.recurrence ?? 'none',
        createdAt: now,
        updatedAt: now,
        completedAt: status === 'done' ? now : null,
      },
    })
    return id
  }, [])

  const updateIssueExtras = useCallback((issueId: string, patch: Partial<IssueExtras>) => {
    dispatch({ type: 'issueExtras/update', issueId, patch })
  }, [])

  const addChecklistItem = useCallback(
    (issueId: string, text: string) => {
      const value = text.trim()
      if (!value) return
      const current = state.issueExtras[issueId]?.checklist ?? []
      dispatch({
        type: 'issueExtras/update',
        issueId,
        patch: { checklist: [...current, { id: uid(), text: value, done: false }] },
      })
    },
    [state.issueExtras],
  )

  const toggleChecklistItem = useCallback(
    (issueId: string, itemId: string) => {
      const current = state.issueExtras[issueId]?.checklist ?? []
      dispatch({
        type: 'issueExtras/update',
        issueId,
        patch: {
          checklist: current.map((item) =>
            item.id === itemId ? { ...item, done: !item.done } : item,
          ),
        },
      })
    },
    [state.issueExtras],
  )

  const removeChecklistItem = useCallback(
    (issueId: string, itemId: string) => {
      const current = state.issueExtras[issueId]?.checklist ?? []
      dispatch({
        type: 'issueExtras/update',
        issueId,
        patch: { checklist: current.filter((item) => item.id !== itemId) },
      })
    },
    [state.issueExtras],
  )

  const addAttachment = useCallback(
    (issueId: string, attachment: Attachment) => {
      const current = state.issueExtras[issueId]?.attachments ?? []
      dispatch({
        type: 'issueExtras/update',
        issueId,
        patch: { attachments: [...current, attachment] },
      })
    },
    [state.issueExtras],
  )

  const removeAttachment = useCallback(
    (issueId: string, attachmentId: string) => {
      const current = state.issueExtras[issueId]?.attachments ?? []
      dispatch({
        type: 'issueExtras/update',
        issueId,
        patch: { attachments: current.filter((item) => item.id !== attachmentId) },
      })
    },
    [state.issueExtras],
  )

  const addSubtask = useCallback(
    (parentId: string, title: string) => {
      const parent = state.issues.find((issue) => issue.id === parentId)
      if (!parent) return ''
      const id = addIssue({ title, projectId: parent.projectId, status: 'todo' })
      dispatch({ type: 'issueExtras/update', issueId: id, patch: { parentId } })
      return id
    },
    [addIssue, state.issues],
  )

  const linkTask = useCallback((key: string, issueId: string | null) => {
    dispatch({ type: 'taskLink/set', key, issueId })
  }, [])
  const updateIssue = useCallback((id: string, patch: Partial<Issue>, workflowStatusId?: string | null) => {
    dispatch({ type: 'issue/update', id, patch, workflowStatusId })
  }, [])

  const reorderWorkflowStatus = useCallback((id: string, targetId: string) => {
    dispatch({ type: 'workflow/reorder', id, targetId })
  }, [])

  const saveWorkflowStatus = useCallback((definition: WorkflowStatus) => {
    dispatch({ type: 'workflow/save', definition })
  }, [])

  const removeWorkflowStatus = useCallback((id: string) => {
    dispatch({ type: 'workflow/remove', id })
  }, [])

  const deleteIssue = useCallback((id: string) => {
    dispatch({ type: 'issue/remove', id })
  }, [])

  const setIssueStatus = useCallback((id: string, status: Status) => {
    dispatch({ type: 'issue/update', id, patch: { status } })
  }, [])

  const toggleIssueDone = useCallback(
    (id: string) => {
      const issue = state.issues.find((candidate) => candidate.id === id)
      if (!issue) return
      dispatch({
        type: 'issue/update',
        id,
        patch: { status: issue.status === 'done' ? 'todo' : 'done' },
      })
    },
    [state.issues],
  )

  const addNote = useCallback((input?: NoteInput) => {
    const id = uid()
    const now = new Date().toISOString()
    dispatch({
      type: 'note/add',
      note: {
        id,
        title: input?.title ?? 'Untitled note',
        content: input?.content ?? '',
        projectId: input?.projectId ?? null,
        tags: input?.tags ?? [],
        pinned: input?.pinned ?? false,
        template: input?.template ?? false,
        createdAt: now,
        updatedAt: now,
      },
    })
    return id
  }, [])

  const updateNote = useCallback((id: string, patch: Partial<Note>) => {
    dispatch({ type: 'note/update', id, patch })
  }, [])

  const deleteNote = useCallback((id: string) => {
    dispatch({ type: 'note/remove', id })
  }, [])

  const toggleNotePin = useCallback(
    (id: string) => {
      const note = state.notes.find((candidate) => candidate.id === id)
      if (!note) return
      dispatch({ type: 'note/update', id, patch: { pinned: !note.pinned } })
    },
    [state.notes],
  )

  const addDocument = useCallback(
    (input?: {
      title?: string
      projectId?: string | null
      folderId?: string | null
      parentId?: string | null
    }) => {
      const id = uid()
      const now = new Date().toISOString()
      dispatch({
        type: 'document/add',
        document: {
          id,
          title: input?.title ?? 'Untitled document',
          content: '',
          projectId: input?.projectId ?? null,
          folderId: input?.folderId ?? null,
          parentId: input?.parentId ?? null,
          pinned: false,
          createdAt: now,
          updatedAt: now,
        },
      })
      return id
    },
    [],
  )

  const updateDocument = useCallback((id: string, patch: Partial<DocumentRecord>) => {
    dispatch({ type: 'document/update', id, patch })
  }, [])

  const deleteDocument = useCallback((id: string) => {
    dispatch({ type: 'document/delete', id })
  }, [])

  const toggleDocumentPin = useCallback((id: string) => {
    dispatch({ type: 'document/pin', id })
  }, [])

  const addFolder = useCallback(
    (kind: FolderKind, name: string, parentId: string | null = null) => {
      const id = uid()
      dispatch({
        type: 'folder/add',
        folder: {
          id,
          name: name.trim() || 'New folder',
          kind,
          parentId,
          createdAt: new Date().toISOString(),
        },
      })
      return id
    },
    [],
  )

  const updateFolder = useCallback((id: string, patch: Partial<FolderRecord>) => {
    dispatch({ type: 'folder/update', id, patch })
  }, [])

  const deleteFolder = useCallback((id: string) => {
    dispatch({ type: 'folder/remove', id })
  }, [])

  const setNoteFolder = useCallback((noteId: string, folderId: string | null) => {
    dispatch({ type: 'noteFolder/set', noteId, folderId })
  }, [])
  const addMilestone = useCallback(
    (input: MilestoneInput) => {
      const id = uid()
      dispatch({
        type: 'milestone/add',
        milestone: {
          id,
          projectId: input.projectId,
          title: input.title.trim() || 'Untitled milestone',
          description: input.description ?? '',
          dueDate: input.dueDate ?? null,
          status: input.status ?? 'open',
          issueIds: input.issueIds ?? [],
          createdAt: new Date().toISOString(),
        },
      })
      return id
    },
    [],
  )

  const updateMilestone = useCallback((id: string, patch: Partial<Milestone>) => {
    dispatch({ type: 'milestone/update', id, patch })
  }, [])

  const deleteMilestone = useCallback((id: string) => {
    dispatch({ type: 'milestone/delete', id })
  }, [])

  const toggleMilestone = useCallback((id: string) => {
    dispatch({ type: 'milestone/toggle', id })
  }, [])
  const addProject = useCallback((input: ProjectInput) => {
    const now = new Date().toISOString()
    dispatch({
      type: 'project/add',
      project: {
        id: uid(),
        name: input.name.trim(),
        key: projectKeyFromName(input.name),
        description: input.description?.trim() ?? '',
        color: input.color ?? 'violet',
        status: 'active',
        createdAt: now,
        targetDate: input.targetDate ?? null,
        currency: input.currency ?? DEFAULT_CURRENCY,
        estimatedCost: input.estimatedCost ?? null,
        actualCost: input.actualCost ?? null,
      },
    })
  }, [])

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    dispatch({ type: 'project/update', id, patch })
  }, [])

  const setTheme = useCallback((theme: Theme) => {
    selectCustomTheme(null)
    dispatch({ type: 'theme/set', theme })
  }, [selectCustomTheme])

  const toggleSidebar = useCallback(() => {
    dispatch({ type: 'sidebar/toggle' })
  }, [])

  const deleteProject = useCallback((id: string, options: ProjectDeleteOptions) => {
    dispatch({ type: 'project/delete', id, options })
  }, [])

  const reorderProjects = useCallback((id: string, beforeId: string | null) => {
    dispatch({ type: 'project/reorder', id, beforeId })
  }, [])

  const reorderIssues = useCallback((id: string, beforeId: string | null, status?: Status) => {
    dispatch({ type: 'issue/reorder', id, beforeId, status })
  }, [])
  const updatePageBackground = useCallback(
    (path: string, patch: Partial<BackgroundSettings> | null) => {
      dispatch({ type: 'appearance/pageBackground', path, patch })
    },
    [],
  )
  const updateIdentity = useCallback((patch: Partial<Identity>) => {
    dispatch({ type: 'identity/update', patch })
  }, [])

  const updateBackground = useCallback((patch: Partial<BackgroundSettings>) => {
    dispatch({ type: 'appearance/background', patch })
  }, [])

  const startTimer = useCallback(
    (input: { taskId?: string | null; projectId?: string | null; description?: string }) => {
      // Only one clock runs at a time; starting a new one stops the current.
      const running = state.timeEntries.find((entry) => !entry.endedAt)
      if (running) {
        dispatch({ type: 'time/update', id: running.id, patch: { endedAt: new Date().toISOString() } })
      }
      const id = uid()
      const now = new Date().toISOString()
      dispatch({
        type: 'time/add',
        entry: {
          id,
          taskId: input.taskId ?? null,
          projectId: input.projectId ?? null,
          description: input.description?.trim() ?? '',
          startedAt: now,
          endedAt: null,
          createdAt: now,
        },
      })
      return id
    },
    [state.timeEntries],
  )

  const stopTimer = useCallback((id: string, description?: string) => {
    const patch: { endedAt: string; description?: string } = { endedAt: new Date().toISOString() }
    if (description !== undefined) patch.description = description
    dispatch({ type: 'time/update', id, patch })
  }, [])

  const addTimeEntry = useCallback(
    (input: {
      taskId?: string | null
      projectId?: string | null
      description: string
      startedAt: string
      endedAt?: string | null
    }) => {
      const id = uid()
      dispatch({
        type: 'time/add',
        entry: {
          id,
          taskId: input.taskId ?? null,
          projectId: input.projectId ?? null,
          description: input.description.trim(),
          startedAt: input.startedAt,
          endedAt: input.endedAt ?? input.startedAt,
          createdAt: new Date().toISOString(),
        },
      })
      return id
    },
    [],
  )

  const deleteTimeEntry = useCallback((id: string) => {
    dispatch({ type: 'time/remove', id })
  }, [])

  const resetData = useCallback(() => {
    dispatch({ type: 'state/reset' })
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      addIssue,
      updateIssueExtras,
      addChecklistItem,
      toggleChecklistItem,
      removeChecklistItem,
      addAttachment,
      removeAttachment,
      addSubtask,
      linkTask,
      updateIssue,
      reorderWorkflowStatus,
      saveWorkflowStatus,
      removeWorkflowStatus,
      deleteIssue,
      toggleIssueDone,
      setIssueStatus,
      addNote,
      updateNote,
      deleteNote,
      toggleNotePin,
      addDocument,
      updateDocument,
      deleteDocument,
      toggleDocumentPin,
      setNoteFolder,
      deleteFolder,
      updateFolder,
      addFolder,
      addMilestone,
      updateMilestone,
      deleteMilestone,
      toggleMilestone,
      addProject,
      updateProject,
      deleteProject,
      reorderProjects,
      reorderIssues,
      updateIdentity,
      updateBackground,
      updatePageBackground,
      startTimer,
      stopTimer,
      addTimeEntry,
      deleteTimeEntry,
      setTheme,
      customThemes,
      toggleSidebar,
      resetData,
    }),
    [
      state,
      addIssue,
      updateIssueExtras,
      addChecklistItem,
      toggleChecklistItem,
      removeChecklistItem,
      addAttachment,
      removeAttachment,
      addSubtask,
      linkTask,
      updateIssue,
      reorderWorkflowStatus,
      saveWorkflowStatus,
      removeWorkflowStatus,
      deleteIssue,
      toggleIssueDone,
      setIssueStatus,
      addNote,
      updateNote,
      deleteNote,
      toggleNotePin,
      addDocument,
      updateDocument,
      deleteDocument,
      toggleDocumentPin,
      setNoteFolder,
      deleteFolder,
      updateFolder,
      addFolder,
      addMilestone,
      updateMilestone,
      deleteMilestone,
      toggleMilestone,
      addProject,
      updateProject,
      deleteProject,
      reorderProjects,
      reorderIssues,
      updateIdentity,
      updateBackground,
      updatePageBackground,
      startTimer,
      stopTimer,
      addTimeEntry,
      deleteTimeEntry,
      setTheme,
      customThemes,
      toggleSidebar,
      resetData,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

//=====> App Hook <=====//

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside <AppProvider>')
  return context
}

export { localISODate }
