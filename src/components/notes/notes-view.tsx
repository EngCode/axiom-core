/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Selection & Tag Actions
 * ===> 03 - List Pane
 * ===> 04 - Editor Pane
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { NotebookPen, Pin, Plus, Search, Trash2, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  PageHeader,
  Select,
} from '@/components/ui'
import { FolderTree } from '@/components/folder-tree'
import { sortNotes } from '@/lib/derive'
import { RichContent, RichTextEditor, plainText } from '@/lib/rich-text'
import type { NotesActions, WritingViewProps } from '@/lib/writing'
import { cn, formatRelative, truncate } from '@/lib/utils'
import { ActionButton, TextControl } from '@/components/sdk-controls'

export function NotesView({ state, actions, workspaceName, projectId, entryDraft, entryActions }: WritingViewProps<NotesActions>) {
  const [folderId, setFolderId] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [tagDraft, setTagDraft] = useState('')
  const handledNew = useRef(false)

  const ordered = useMemo(() => sortNotes(state.notes), [state.notes])
  const project = state.projects.find((item) => item.id === projectId)
  const selectedId = searchParams.get('note')


  const folderScope = useMemo(() => {
    if (!folderId) return null
    const ids = new Set<string>()
    const visit = (id: string) => {
      if (ids.has(id)) return
      ids.add(id)
      for (const folder of state.folders) {
        if (folder.parentId === id) visit(folder.id)
      }
    }
    visit(folderId)
    return ids
  }, [folderId, state.folders])

  const folderCounts = useMemo(() => {
    const result: Record<string, number> = {}
    for (const note of state.notes) {
      const assigned = state.noteFolders[note.id]
      if (assigned) result[assigned] = (result[assigned] ?? 0) + 1
    }
    return result
  }, [state.notes, state.noteFolders])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return ordered.filter((note) => {
      if (projectId && note.projectId !== projectId) return false
      if (folderScope && !folderScope.has(state.noteFolders[note.id] ?? '')) return false
      if (!needle) return true
      return `${note.title} ${note.content} ${note.tags.join(' ')}`
        .toLowerCase()
        .includes(needle)
    })
  }, [folderScope, ordered, projectId, query, state.noteFolders])
  const savedNote = filtered.find((note) => note.id === selectedId) ?? filtered[0]
  const draft = savedNote && entryDraft?.(savedNote.id)
  const selected = savedNote ? { ...savedNote, ...draft } : null

  useEffect(() => {
    setTagDraft('')
  }, [selected?.id])

  const addNote = actions?.addNote
  const wantsNewNote = searchParams.get('new')

  useEffect(() => {
    if (!wantsNewNote || handledNew.current || !addNote) return
    handledNew.current = true
    void Promise.resolve(addNote()).then((id) => { if (id) setSearchParams({ note: id }, { replace: true }) })
  }, [wantsNewNote, addNote, setSearchParams])

  function selectNote(id?: string) {
    setSearchParams({ ...(projectId ? { project: projectId } : {}), ...(id ? { note: id } : {}) }, { replace: true })
  }

  async function createNote() {
    const id = await actions?.addNote(projectId ? { projectId } : undefined, folderId)
    if (id) {
      setQuery('')
      selectNote(id)
    }
  }

  async function removeNote(id: string, title: string) {
    if (!actions || !window.confirm(`Delete “${title || 'Untitled note'}”? This cannot be undone.`)) return
    if (await actions.deleteNote(id) === false) return
    const next = filtered.find((note) => note.id !== id)
    selectNote(next?.id)
  }

  function commitTag() {
    if (!selected || !actions) return
    const additions = tagDraft
      .split(',')
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean)
    if (additions.length === 0) return
    actions?.updateNote(selected.id, { tags: Array.from(new Set([...selected.tags, ...additions])) })
    setTagDraft('')
  }

  return (
    <div className="material-stack animate-fade-in">
      <PageHeader
        eyebrow={workspaceName ?? 'Workspace'}
        title={project ? `${project.name} · Notes` : 'Notes'}
        description="Long-form thinking, meeting notes and the paragraphs that do not fit in a task."
        actions={actions && (
          <Button variant="primary" onClick={createNote}>
            <Plus className="size-3.5" />
            New note
          </Button>
        )}
      />

      <div className="material-grid grid lg:h-[calc(100vh-13rem)] lg:min-h-[540px] lg:grid-cols-[290px_1fr]">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <FolderTree
            folders={state.folders}
            kind="notes"
            selectedId={folderId}
            onSelect={setFolderId}
            counts={folderCounts}
            total={state.notes.length}
            onCreate={actions && ((parentId, name) => actions.addFolder('notes', name, parentId))}
            onRename={actions && ((folder, name) => actions.updateFolder(folder.id, { name }))}
            onDelete={actions && ((folder) => actions.deleteFolder(folder.id))}
          />

          <div className="flex items-center gap-1.5 border-b border-line p-2.5">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search notes…"
                aria-label="Search notes"
                className="h-8 ps-8 text-[12.5px]"
              />
            </div>
            {actions && <IconButton label="New note" onClick={createNote}>
              <Plus className="size-4" />
            </IconButton>}
          </div>

          <div className="slim-scroll min-h-0 flex-1 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="px-3 py-8 text-center text-[12px] text-fg-subtle">
                {query.trim() ? 'No notes match that search.' : 'No notes yet.'}
              </p>
            ) : (
              filtered.map((note) => {
                const isActive = note.id === selected?.id
                return (
                  <ActionButton
                    key={note.id}
                    type="button"
                    onClick={() => selectNote(note.id)}
                    className={cn(
                      'block w-full rounded-lg px-2.5 py-2 text-start transition-colors',
                      isActive ? 'bg-surface-2' : 'hover:bg-surface-2/60',
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      {note.pinned ? <Pin className="size-3 shrink-0 text-accent" /> : null}
                      <span className="truncate text-[12.5px] font-medium text-fg">
                        {note.title || 'Untitled note'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-fg-subtle">
                      {truncate(plainText(note.content), 80) || 'Empty note'}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      {note.tags.slice(0, 2).map((tag) => (
                        <span key={tag} className="text-[9.5px] text-fg-subtle">
                          #{tag}
                        </span>
                      ))}
                      <span className="ms-auto text-[9.5px] text-fg-subtle">
                        {formatRelative(note.updatedAt)}
                      </span>
                    </div>
                  </ActionButton>
                )
              })
            )}
          </div>
        </Card>

        {selected ? (
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-4 py-2">
              <span className="shrink-0 whitespace-nowrap text-[10.5px] text-fg-subtle">
                {selected.pinned ? 'Pinned' : 'Note'} · saved {formatRelative(selected.updatedAt)}
              </span>
              <div className="ms-auto flex flex-wrap items-center gap-1.5">
                <Select
                  value={(draft ? draft.folderId : state.noteFolders[selected.id]) ?? ''}
                  onValueChange={(selectedValue) => actions?.setNoteFolder(selected.id, selectedValue || null)}
                  disabled={!actions}
                  aria-label="Note folder"
                  className="h-6 w-auto min-w-[104px] border-transparent bg-transparent pr-6 text-[10.5px] text-fg-subtle hover:border-line"
                >
                  <option value="">No folder</option>
                  {state.folders
                    .filter((folder) => folder.kind === 'notes')
                    .map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.name}
                      </option>
                    ))}
                </Select>
                <Select
                  value={selected.projectId ?? ''}
                  onValueChange={(selectedValue) => actions?.updateNote(selected.id, { projectId: selectedValue || null })}
                  disabled={!actions}
                  aria-label="Note project"
                  className="h-6 w-auto min-w-[112px] border-transparent bg-transparent pr-6 text-[10.5px] text-fg-subtle hover:border-line"
                >
                  <option value="">No project</option>
                  {state.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={state.taskLinks[`note:${selected.id}`] ?? ''}
                  onValueChange={(selectedValue) => actions?.linkTask(`note:${selected.id}`, selectedValue || null)}
                  disabled={!actions}
                  aria-label="Linked task"
                  className="h-6 w-auto min-w-[112px] border-transparent bg-transparent pr-6 text-[10.5px] text-fg-subtle hover:border-line"
                >
                  <option value="">No task</option>
                  {state.issues.map((issue) => (
                    <option key={issue.id} value={issue.id}>
                      {issue.key ? `${issue.key} · ` : ''}{issue.title}
                    </option>
                  ))}
                </Select>
                {actions && <>
                  <IconButton
                    label={selected.pinned ? 'Unpin note' : 'Pin note'}
                    onClick={() => actions?.toggleNotePin(selected.id)}
                    className={selected.pinned ? 'text-accent hover:text-accent' : ''}
                  >
                    <Pin className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label="Delete note"
                    onClick={() => removeNote(selected.id, selected.title)}
                    className="hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </IconButton>
                </>}
              </div>
            </div>

            <div className="slim-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4 sm:px-6">
              <TextControl
                value={selected.title}
                onChange={(event) => actions?.updateNote(selected.id, { title: event.target.value })}
                placeholder="Untitled note"
                readOnly={!actions}
                aria-label="Note title"
                className="w-full bg-transparent font-display text-[22px] font-semibold tracking-[-0.02em] text-fg outline-none placeholder:text-fg-subtle/70"
              />

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {selected.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface-2 py-0.5 pr-0.5 pl-2 text-[10px] text-fg-muted"
                  >
                    #{tag}
                    {actions && <ActionButton
                      type="button"
                      aria-label={`Remove tag ${tag}`}
                      onClick={() =>
                        actions?.updateNote(selected.id, {
                          tags: selected.tags.filter((candidate) => candidate !== tag),
                        })
                      }
                      className="grid size-3.5 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
                    >
                      <X className="size-2.5" />
                    </ActionButton>}
                  </span>
                ))}
                {actions && <TextControl
                  value={tagDraft}
                  onChange={(event) => setTagDraft(event.target.value)}
                  onBlur={commitTag}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ',') {
                      event.preventDefault()
                      commitTag()
                    } else if (event.key === 'Backspace' && !tagDraft && selected.tags.length > 0) {
                      actions?.updateNote(selected.id, { tags: selected.tags.slice(0, -1) })
                    }
                  }}
                  placeholder="+ tag"
                  aria-label="Add a tag"
                  className="h-5 w-[64px] bg-transparent text-[10.5px] text-fg-subtle outline-none placeholder:text-fg-subtle/70"
                />}
              </div>

              {actions ? <RichTextEditor
                key={selected.id}
                value={selected.content}
                onChange={(content) => actions?.updateNote(selected.id, { content })}
                placeholder="Start writing…"
                className="mt-3 flex-1 border-0 bg-transparent"
                minHeight={320}
                shared={Boolean(workspaceName)}
              /> : <RichContent content={selected.content} className="mt-3" />}
              {entryActions?.(selected.id)}
            </div>
          </Card>
        ) : (
          <Card className="flex min-h-0 flex-col justify-center">
            <EmptyState
              icon={<NotebookPen className="size-4" />}
              title={actions ? "Start your first note" : "No notes yet"}
              description={actions && (workspaceName ? "Create a shared note for your team." : "Notes are for the thinking that does not fit into a task.")}
              action={actions && (
                <Button size="sm" variant="primary" onClick={createNote}>
                  <Plus className="size-3.5" />
                  New note
                </Button>
              )}
            />
          </Card>
        )}
      </div>
    </div>
  )
}
