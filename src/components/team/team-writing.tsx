/**======> Reference By Comment <======
 * ===> 01 - Drafts & Save Controls
 * ===> 02 - Team Writing View
 */

import { useEffect, useState } from 'react'
import { DocumentsView } from '@/components/documents/documents-view'
import { NotesView } from '@/components/notes/notes-view'
import { Button } from '@/components/ui'
import type { Session, TeamData } from '@/lib/team/team-api'
import type { FolderKind } from '@/lib/types'
import { useTeamWriting, type WritingDraft, type WritingEntry } from '@/lib/team/use-team-writing'
import type { DocumentsActions, NotesActions, WritingActions, WritingState } from '@/lib/writing'

//=====> Drafts & Save Controls <=====//

const EMPTY_DRAFT: WritingDraft = {
  title: '', content: '', tags: [], pinned: false, projectId: null, taskId: null, folderId: null, parentId: null,
}

type EntryDraft = { base: WritingEntry; fields: WritingDraft }

function entryFields({ title, content, tags, pinned, projectId, taskId, folderId, parentId }: WritingEntry): WritingDraft {
  return { title, content, tags, pinned, projectId, taskId, folderId, parentId }
}

function SaveEntryBar({ changed, stale, pending, onSave, onDiscard }: {
  changed: boolean
  stale: boolean
  pending: boolean
  onSave: () => void
  onDiscard: () => void
}) {
  return (
    <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-line bg-surface p-2">
      <span className="me-auto text-xs text-fg-muted" role="status">
        {stale ? 'Someone saved a newer version.' : changed ? 'Unsaved changes' : 'Saved'}
      </span>
      {changed && <Button size="sm" variant="ghost" disabled={pending} onClick={onDiscard}>
        {stale ? 'Reload saved version' : 'Discard changes'}
      </Button>}
      <Button size="sm" variant="primary" disabled={!changed || pending || stale} onClick={onSave}>
        {pending ? 'Saving…' : 'Save changes'}
      </Button>
    </div>
  )
}

//=====> Team Writing View <=====//

export function TeamWriting({ session, workspace, kind, projects, tasks, canWrite, projectId }: {
  session: Session
  workspace: { id: string; name: string }
  kind: FolderKind
  projects: TeamData['projects']
  tasks: TeamData['tasks']
  canWrite: boolean
  projectId: string | null
}) {
  const writing = useTeamWriting(session, workspace.id, kind)
  const [drafts, setDrafts] = useState<Record<string, EntryDraft>>({})
  const hasDrafts = Object.keys(drafts).length > 0

  useEffect(() => {
    if (!hasDrafts) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasDrafts])

  if (!writing.data) return <p role="status" className="text-sm text-fg-muted">{writing.loadError || 'Loading shared content…'}</p>

  const { entries, folders, role } = writing.data
  const editable = canWrite && role !== 'viewer'
  const visibleEntries = entries.map((entry) => {
    const draft = editable ? drafts[entry.id] : undefined
    return draft ? { ...entry, ...draft.fields } : entry
  })
  const state: WritingState = {
    notes: kind === 'notes' ? entries : [],
    documents: kind === 'documents' ? entries : [],
    folders, projects, issues: tasks,
    noteFolders: Object.fromEntries(entries.flatMap(({ id, folderId }) => folderId ? [[id, folderId]] : [])),
    taskLinks: Object.fromEntries(visibleEntries.flatMap(({ id, taskId }) => taskId ? [[(kind === 'notes' ? 'note:' : 'doc:') + id, taskId]] : [])),
  }

  function edit(id: string, patch: Partial<WritingDraft>) {
    const entry = entries.find((item) => item.id === id)
    if (!entry || !editable) return
    setDrafts((current) => {
      const draft = current[id] ?? { base: entry, fields: entryFields(entry) }
      return { ...current, [id]: { base: draft.base, fields: { ...draft.fields, ...patch } } }
    })
  }

  function discard(id: string) {
    writing.clearError()
    setDrafts(({ [id]: skipped, ...remaining }) => remaining)
  }

  async function save(id: string) {
    const draft = drafts[id]
    if (!draft) return
    const saved = await writing.saveEntry(draft.fields, draft.base)
    if (!saved) return
    setDrafts((current) => {
      if (!current[id]) return current
      if (current[id] !== draft) return { ...current, [id]: { ...current[id], base: saved } }
      const { [id]: skipped, ...remaining } = current
      return remaining
    })
  }

  function requestDelete(id: string) {
    const entry = drafts[id]?.base ?? entries.find((item) => item.id === id)
    return entry ? writing.deleteEntry(entry).then((result) => {
      if (result) discard(id)
      return Boolean(result)
    }) : Promise.resolve(false)
  }

  function togglePin(id: string) {
    edit(id, { pinned: !visibleEntries.find((entry) => entry.id === id)?.pinned })
  }

  async function create(fields: Partial<WritingDraft>) {
    const entry = await writing.saveEntry({ ...EMPTY_DRAFT, ...fields })
    return entry?.id ?? null
  }

  const folderActions: WritingActions = {
    addFolder: async (_, name, parentId) => {
      if (!await writing.saveFolder(name, parentId ?? null)) throw new Error('Could not create the folder.')
    },
    updateFolder: async (id, { name }) => {
      const folder = writing.data?.folders.find((entry) => entry.id === id)
      if (name && (!folder || !await writing.saveFolder(name, folder.parentId, id))) throw new Error('Could not rename the folder.')
    },
    deleteFolder: async (id) => {
      if (!(await writing.deleteFolder(id))?.changed) throw new Error('Could not delete the folder.')
    },
    linkTask: (key, taskId) => edit(key.slice(key.indexOf(':') + 1), { taskId }),
  }
  const noteActions: NotesActions = {
    ...folderActions,
    addNote: (input, folderId) => create({ title: 'Untitled note', projectId: input?.projectId ?? null, folderId: folderId ?? null }),
    updateNote: (id, patch) => edit(id, patch),
    deleteNote: requestDelete,
    toggleNotePin: togglePin,
    setNoteFolder: (id, folderId) => edit(id, { folderId }),
  }
  const documentActions: DocumentsActions = {
    ...folderActions,
    addDocument: ({ title, projectId, folderId, parentId }) => create({
      title, projectId, folderId: folderId ?? null, parentId: parentId ?? null,
    }),
    updateDocument: (id, patch) => edit(id, patch),
    deleteDocument: requestDelete,
    toggleDocumentPin: togglePin,
  }

  function entryDraft(id: string) {
    return editable ? drafts[id]?.fields : undefined
  }

  function entryActions(id: string) {
    const draft = drafts[id]
    const entry = entries.find((item) => item.id === id)
    return editable && (
      <SaveEntryBar changed={!!draft} stale={!!draft && entry?.revision !== draft.base.revision}
        pending={writing.pending} onSave={() => void save(id)} onDiscard={() => discard(id)} />
    )
  }

  return (
    <>
      {writing.loadError && <p role="status" className="text-sm text-danger">{writing.loadError}</p>}
      {writing.actionError && <p role="alert" className="text-sm text-danger">{writing.actionError}</p>}
      {kind === 'notes'
        ? <NotesView state={state} actions={editable ? noteActions : undefined} workspaceName={workspace.name} projectId={projectId} entryDraft={entryDraft} entryActions={entryActions} />
        : <DocumentsView state={state} actions={editable ? documentActions : undefined} workspaceName={workspace.name} projectId={projectId} entryDraft={entryDraft} entryActions={entryActions} />}
    </>
  )
}
