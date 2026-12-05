/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Selection & Tag Actions
 * ===> 03 - List Pane
 * ===> 04 - Editor Pane
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, NotebookPen, Pin, Plus, Trash2, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import {
  Button,
  Card,
  EmptyState,
  IconButton,
  PageHeader,
  Select,
} from '@/components/ui'
import { FolderTree } from '@/components/folder-tree'
import { WritingSearch } from '@/components/writing-search'
import { sortNotes } from '@/lib/derive'
import { RichContent, RichTextEditor, plainText } from '@/lib/rich-text'
import type { NotesActions, WritingViewProps } from '@/lib/writing'
import { cn, formatRelative, truncate } from '@/lib/utils'
import { ActionButton, TextControl } from '@/components/sdk-controls'

export function NotesView({ state, actions, workspaceName, projectId, entryDraft, entryActions }: WritingViewProps<NotesActions>) {
  const [selectedFolder, setFolderId] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [tagDraft, setTagDraft] = useState('')
  const handledNew = useRef(false)

  const ordered = useMemo(() => sortNotes(state.notes), [state.notes])
  const project = state.projects.find((item) => item.id === projectId)
  const selectedId = searchParams.get('note')
  const folderId = state.folders.some(({ id, kind }) => id === selectedFolder && kind === 'notes') ? selectedFolder : null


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
      if (projectId && note.projectId !== projectId) continue
      const assigned = state.noteFolders[note.id]
      if (assigned) result[assigned] = (result[assigned] ?? 0) + 1
    }
    return result
  }, [state.notes, state.noteFolders, projectId])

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
  const backlinks = useMemo(() => {
    if (!selected) return []
    const needle = selected.title.trim().toLowerCase()
    if (needle.length < 3) return []
    return state.notes.filter((note) => note.id !== selected.id && note.content.toLowerCase().includes(needle))
  }, [selected, state.notes])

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
          <>
            <Button variant="primary" onClick={createNote}>
              <Plus className="size-3.5" />
              New note
            </Button>
            {state.notes.some((note) => note.template) && (
              <Select
              aria-label="New note from template"
              value=""
              onValueChange={(selectedValue) => {
                if (!selectedValue || !actions) return
                const template = state.notes.find((note) => note.id === selectedValue)
                if (!template) return
                void Promise.resolve(actions.addNote({ title: template.title, content: template.content, projectId: template.projectId, tags: [...template.tags], template: false })).then((id) => {
                  if (id) {
                    if (template.projectId === null) actions.setNoteFolder?.(id, state.noteFolders[template.id] ?? null)
                    selectNote(id)
                  }
                })
              }}
              controlSize="sm" className="text-[12.5px]"
            >
              <option value="">New from template…</option>
              {state.notes.filter((note) => note.template).map((note) => (
                <option key={note.id} value={note.id}>{note.title || 'Untitled template'}</option>
              ))}
            </Select>
          )}
          </>
        )}
      />

      <div className="writing-workspace">
        <Card aria-label="Notes explorer" className="writing-rail">
          <FolderTree
            folders={state.folders}
            kind="notes"
            selectedId={folderId}
            onSelect={setFolderId}
            counts={folderCounts}
            total={projectId ? state.notes.filter((note) => note.projectId === projectId).length : state.notes.length}
            onCreate={actions && ((parentId, name) => actions.addFolder('notes', name, parentId))}
            onRename={actions && ((folder, name) => actions.updateFolder(folder.id, { name }))}
            onDelete={actions && ((folder) => actions.deleteFolder(folder.id))}
          />

          <WritingSearch kind="notes" query={query} onQueryChange={setQuery} onCreate={actions && createNote} />

          <div className="writing-results slim-scroll" aria-label="Notes list">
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
                    aria-pressed={isActive}
                    className={cn(
                      'writing-note-row',
                      isActive && 'writing-result-selected',
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      {note.pinned ? <Pin className="size-3 shrink-0 text-accent" /> : null}
                      {note.template ? <FileText className="size-3 shrink-0 text-fg-subtle" aria-label="Template" /> : null}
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
          <Card aria-label="Note editor" className="writing-editor">
            <div className="writing-editor-head">
              <div className="writing-editor-meta">
                <NotebookPen aria-hidden="true" className="size-4 text-accent" />
                <span>{selected.pinned ? 'Pinned note' : 'Note'}</span>
                <span className="ms-auto">Edited {formatRelative(selected.updatedAt)}</span>
              </div>
              <TextControl value={selected.title} onChange={(event) => actions?.updateNote(selected.id, { title: event.target.value })}
                placeholder="Untitled note" readOnly={!actions} aria-label="Note title" className="writing-title" />
              <div className="writing-editor-controls">
                <Select
                  value={(draft ? draft.folderId : state.noteFolders[selected.id]) ?? ''}
                  onValueChange={(selectedValue) => actions?.setNoteFolder(selected.id, selectedValue || null)}
                  disabled={!actions}
                  aria-label="Note folder"
                  className="writing-select"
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
                  className="writing-select"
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
                  className="writing-select"
                >
                  <option value="">No task</option>
                  {state.issues.map((issue) => (
                    <option key={issue.id} value={issue.id}>
                      {issue.key ? `${issue.key} · ` : ''}{issue.title}
                    </option>
                  ))}
                </Select>
                {actions && <>
                  <Select
                    value=""
                    onValueChange={(selectedValue) => {
                      if (!selectedValue || !actions || !selected) return
                      const target = state.notes.find((note) => note.id === selectedValue)
                      if (!target) return
                      const token = `[[${target.title || 'Untitled note'}]]`
                      actions.updateNote(selected.id, { content: `${selected.content}\n${token}`.trim() })
                    }}
                    aria-label="Insert link to note"
                    className="writing-select"
                  >
                    <option value="">Insert link…</option>
                    {state.notes.filter((note) => note.id !== selected.id).map((note) => (
                      <option key={note.id} value={note.id}>{note.title || 'Untitled note'}</option>
                    ))}
                  </Select>
                  <IconButton
                    label={selected.pinned ? 'Unpin note' : 'Pin note'}
                    onClick={() => actions?.toggleNotePin(selected.id)}
                    className={selected.pinned ? 'text-accent hover:text-accent' : ''}
                  >
                    <Pin className="size-3.5" />
                  </IconButton>
                  <IconButton
                    label={selected.template ? 'Unmark template' : 'Mark as template'}
                    onClick={() => actions?.updateNote(selected.id, { template: !selected.template })}
                    className={selected.template ? 'text-accent hover:text-accent' : ''}
                  >
                    <FileText className="size-3.5" />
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

            <div className="writing-editor-body">
              <div className="flex flex-wrap items-center gap-1.5">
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
              {backlinks.length > 0 && (
                <div className="mt-3 border-t border-line pt-2">
                  <p className="text-[10.5px] font-medium text-fg-subtle">Linked from</p>
                  <ul className="mt-1 space-y-1">
                    {backlinks.map((note) => (
                      <li key={note.id}>
                        <ActionButton type="button" onClick={() => selectNote(note.id)}
                          className="text-[11.5px] text-fg-muted hover:text-fg">
                          {note.title || 'Untitled note'}
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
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
