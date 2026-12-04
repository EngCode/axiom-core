/**======> Reference By Comment <======
 * ===> 01 - Document Editor
 */

import { useState, type ReactNode } from 'react'
import { ArrowLeft, Eye, Pencil, Pin, PinOff, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, IconButton, Select } from '@/components/ui'
import { RichContent, RichTextEditor } from '@/lib/rich-text'
import type { DocumentRecord } from '@/lib/types'
import { cn, formatRelative } from '@/lib/utils'
import type { DocumentsActions, WritingState } from '@/lib/writing'
import { ActionButton, TextControl, ToggleButton } from '@/components/sdk-controls'

//=====> Document Editor <=====//

export function DocumentEditor({
  document,
  state,
  actions,
  projectHref,
  entryActions,
  onDeleted,
  onSelect,
  onCreateChild,
}: {
  document: DocumentRecord
  state: WritingState
  actions?: DocumentsActions
  projectHref: (id: string) => string
  entryActions?: (id: string) => ReactNode
  onDeleted: () => void
  onSelect: (id: string) => void
  onCreateChild: () => void
}) {
  //===> Read & Mutate <===//
  const [preview, setPreview] = useState(false)

  //===> Derive Project <===//
  const project = state.projects.find((candidate) => candidate.id === document.projectId)
  const parent = state.documents.find((candidate) => candidate.id === document.parentId)
  const blocked = new Set<string>([document.id])
  let grew = true
  while (grew) {
    grew = false
    for (const candidate of state.documents) {
      if (candidate.parentId && blocked.has(candidate.parentId) && !blocked.has(candidate.id)) {
        blocked.add(candidate.id)
        grew = true
      }
    }
  }
  const parentOptions = state.documents.filter((candidate) => !blocked.has(candidate.id))
  const words = document.content.trim() ? document.content.trim().split(/\s+/).length : 0

  //===> Delete With Confirmation <===//
  async function handleDelete() {
    if (!actions || !window.confirm(`Delete “${document.title}”? This cannot be undone.`)) return
    if (await actions.deleteDocument(document.id) === false) return
    onDeleted()
  }

  //===> Render Editor <===//
  return (
    <Card className="flex min-h-[560px] flex-col overflow-hidden">
      <div className="border-b border-line p-3">
        {parent ? (
          <ActionButton
            type="button"
            onClick={() => onSelect(parent.id)}
            className="mb-2 inline-flex items-center gap-1 text-[10.5px] text-fg-subtle transition-colors hover:text-fg"
          >
            <ArrowLeft className="size-3 rtl:rotate-180" />
            {parent.title || 'Untitled page'}
          </ActionButton>
        ) : project ? (
          <Link
            to={projectHref(project.id)}
            className="mb-2 inline-flex items-center gap-1 text-[10.5px] text-fg-subtle transition-colors hover:text-fg"
          >
            <ArrowLeft className="size-3 rtl:rotate-180" />
            {project.name}
          </Link>
        ) : null}

        <TextControl
          value={document.title}
          onChange={(event) => actions?.updateDocument(document.id, { title: event.target.value })}
          readOnly={!actions}
          aria-label="Document title"
          className="w-full bg-transparent text-[19px] font-semibold tracking-[-0.02em] text-fg outline-none placeholder:text-fg-subtle"
          placeholder="Untitled document"
        />

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px] text-fg-subtle">
          <Select
            value={document.projectId ?? ''}
            onValueChange={(selectedValue) => actions?.updateDocument(document.id, { projectId: selectedValue || null })}
            disabled={!actions}
            aria-label="Document project"
            className="h-7 rounded-control border border-line bg-surface-2 px-1.5 text-[10.5px] text-fg-muted outline-none"
          >
            <option value="">No project</option>
            {state.projects.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </Select>
          <Select
            value={state.taskLinks[`doc:${document.id}`] ?? ''}
            onValueChange={(selectedValue) => actions?.linkTask(`doc:${document.id}`, selectedValue || null)}
            disabled={!actions}
            aria-label="Linked task"
            className="h-7 max-w-[200px] rounded-control border border-line bg-surface-2 px-1.5 text-[10.5px] text-fg-muted outline-none"
          >
            <option value="">No task</option>
            {state.issues.map((issue) => (
              <option key={issue.id} value={issue.id}>
                {issue.key ? `${issue.key} · ` : ''}{issue.title}
              </option>
            ))}
          </Select>
          <Select
            value={document.folderId ?? ''}
            onValueChange={(selectedValue) => actions?.updateDocument(document.id, { folderId: selectedValue || null })}
            disabled={!actions}
            aria-label="Document folder"
            className="h-7 max-w-[150px] rounded-control border border-line bg-surface-2 px-1.5 text-[10.5px] text-fg-muted outline-none"
          >
            <option value="">No folder</option>
            {state.folders
              .filter((folder) => folder.kind === 'documents')
              .map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
          </Select>
          <Select
            value={document.parentId ?? ''}
            onValueChange={(selectedValue) => actions?.updateDocument(document.id, { parentId: selectedValue || null })}
            disabled={!actions}
            aria-label="Parent page"
            className="h-7 max-w-[160px] rounded-control border border-line bg-surface-2 px-1.5 text-[10.5px] text-fg-muted outline-none"
          >
            <option value="">Top-level page</option>
            {parentOptions.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.title || 'Untitled page'}
              </option>
            ))}
          </Select>
          <span>Edited {formatRelative(document.updatedAt)}</span>
          {actions && <div className="ms-auto flex items-center gap-0.5">
            <IconButton label="New subpage" onClick={onCreateChild}>
              <Plus className="size-3.5" />
            </IconButton>
            <IconButton
              label={document.pinned ? 'Unpin document' : 'Pin document'}
              onClick={() => actions?.toggleDocumentPin(document.id)}
            >
              {document.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
            </IconButton>
            <IconButton
              label="Delete document"
              className="text-danger hover:bg-danger/10"
              onClick={handleDelete}
            >
              <Trash2 className="size-3.5" />
            </IconButton>
          </div>}
        </div>
      </div>

      {actions && <div className="flex items-center justify-between border-b border-line bg-surface-2/30 px-3 py-1.5">
        <div className="inline-flex items-center rounded-control border border-line bg-surface p-0.5">
          <ToggleButton
            onPressedChange={() => setPreview(false)}
            pressed={!preview}
            className={cn(
              'inline-flex items-center gap-1 rounded-control px-2 py-0.5 text-[10.5px] transition-colors',
              preview ? 'text-fg-subtle hover:text-fg' : 'bg-surface-3 text-fg',
            )}
          >
            <Pencil className="size-3" />
            Write
          </ToggleButton>
          <ToggleButton
            onPressedChange={() => setPreview(true)}
            pressed={preview}
            className={cn(
              'inline-flex items-center gap-1 rounded-control px-2 py-0.5 text-[10.5px] transition-colors',
              preview ? 'bg-surface-3 text-fg' : 'text-fg-subtle hover:text-fg',
            )}
          >
            <Eye className="size-3" />
            Preview
          </ToggleButton>
        </div>
        <span className="text-[10px] text-fg-subtle tabular-nums">
          {words} {words === 1 ? 'word' : 'words'}
        </span>
      </div>}

      {preview || !actions ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {document.content.trim() ? (
            <RichContent content={document.content} />
          ) : (
            <p className="text-[12px] text-fg-subtle">Nothing written yet.</p>
          )}
        </div>
      ) : (
        <RichTextEditor
          key={document.id}
          value={document.content}
          onChange={(content) => actions?.updateDocument(document.id, { content })}
          placeholder="Start writing…"
          className="m-3 flex-1 border-0 bg-transparent"
          minHeight={420}
          shared={Boolean(entryActions)}
        />
      )}
      {entryActions?.(document.id)}
    </Card>
  )
}
