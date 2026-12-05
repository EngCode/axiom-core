import type { ReactNode } from 'react'
import type { AppState, DocumentRecord, FolderKind, FolderRecord, Issue, Note, NoteInput } from './types'

//=====> Shared Writing View Contracts <=====//

export type WritingState = Pick<AppState, 'folders' | 'notes' | 'documents' | 'noteFolders' | 'taskLinks'> & {
  projects: Pick<AppState['projects'][number], 'id' | 'name'>[]
  issues: (Pick<Issue, 'id' | 'title'> & { key?: string })[]
}

type CreateResult = string | null | Promise<string | null>
type DeleteResult = void | Promise<boolean>

export interface WritingActions {
  addFolder: (kind: FolderKind, name: string, parentId?: string | null) => void | string | Promise<void>
  updateFolder: (id: string, patch: Partial<FolderRecord>) => void | Promise<void>
  deleteFolder: (id: string) => void | Promise<void>
  linkTask: (key: string, issueId: string | null) => void
}

export interface NotesActions extends WritingActions {
  addNote: (input?: NoteInput, folderId?: string | null) => CreateResult
  updateNote: (id: string, patch: Partial<Note>) => void
  deleteNote: (id: string) => DeleteResult
  toggleNotePin: (id: string) => void
  setNoteFolder: (id: string, folderId: string | null) => void
}

export interface DocumentsActions extends WritingActions {
  addDocument: (input: Pick<DocumentRecord, 'title' | 'projectId' | 'folderId' | 'parentId'>) => CreateResult
  updateDocument: (id: string, patch: Partial<DocumentRecord>) => void
  deleteDocument: (id: string) => DeleteResult
  toggleDocumentPin: (id: string) => void
}

export interface WritingViewProps<Actions> {
  state: WritingState
  actions?: Actions
  workspaceName?: string
  projectId?: string | null
  entryDraft?: (id: string) => Partial<Note & DocumentRecord> | undefined
  entryActions?: (id: string) => ReactNode
}
