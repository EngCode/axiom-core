/**======> Reference By Comment <======
 * ===> 01 - Folder Views
 * ===> 02 - Folder Actions
 */

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, FolderOpen, FolderPlus, LayoutGrid, List, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control'

import type { FolderKind, FolderRecord } from '@/lib/types'
import { cn, pluralize } from '@/lib/utils'
import { ActionButton } from '@/components/sdk-controls'
import { Button, Field, IconButton, Input, Modal } from '@/components/ui'

type FolderView = 'list' | 'grid'
type FolderAction = { kind: 'create'; parentId: string | null } | { kind: 'rename' | 'delete'; folder: FolderRecord }
const FOLDER_VIEW_KEY = 'axiom.writing.folder-view'
const FOLDER_ART = { notes: '/folders-icons/Notes.svg', documents: '/folders-icons/Documents.svg' }

//=====> Folder Views <=====//

export function FolderTree({ folders, kind, selectedId, onSelect, counts, total, onCreate, onRename, onDelete }: {
  folders: FolderRecord[]
  kind: FolderKind
  selectedId: string | null
  onSelect: (id: string | null) => void
  counts: Record<string, number>
  total: number
  onCreate?: (parentId: string | null, name: string) => void | string | Promise<void>
  onRename?: (folder: FolderRecord, name: string) => void | Promise<void>
  onDelete?: (folder: FolderRecord) => void | Promise<void>
}) {
  const [view, setView] = useState<FolderView>(() => localStorage.getItem(FOLDER_VIEW_KEY) === 'grid' ? 'grid' : 'list')
  const [action, setAction] = useState<FolderAction | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const folderContent = useRef<HTMLDivElement>(null)
  const focusBreadcrumb = useRef(false)
  const scoped = folders.filter((folder) => folder.kind === kind)
  const byId = new Map(scoped.map((folder) => [folder.id, folder]))
  const children = new Map<string | null, FolderRecord[]>()
  for (const folder of scoped) {
    const parent = folder.parentId && byId.has(folder.parentId) ? folder.parentId : null
    children.set(parent, [...(children.get(parent) ?? []), folder])
  }
  const current = selectedId ? byId.get(selectedId) : undefined
  const path: FolderRecord[] = []
  const visited = new Set<string>()
  for (let parent = current; parent && !visited.has(parent.id); parent = parent.parentId ? byId.get(parent.parentId) : undefined) {
    path.unshift(parent)
    visited.add(parent.id)
  }

  useEffect(() => {
    if (!focusBreadcrumb.current) return
    focusBreadcrumb.current = false
    folderContent.current?.focus()
  }, [selectedId])

  function changeView(value: FolderView | null) {
    if (value !== 'list' && value !== 'grid') return
    setView(value)
    localStorage.setItem(FOLDER_VIEW_KEY, value)
  }

  function choose(id: string | null, keyboard = false) {
    if (id === selectedId) return
    focusBreadcrumb.current = keyboard && view === 'grid'
    onSelect(id)
  }

  function openAction(next: FolderAction) {
    setName(next.kind === 'rename' ? next.folder.name : '')
    setError(null)
    setAction(next)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || busy || (action.kind !== 'delete' && !name.trim())) return
    setBusy(true)
    setError(null)
    try {
      if (action.kind === 'create') await onCreate?.(action.parentId, name.trim())
      if (action.kind === 'rename') await onRename?.(action.folder, name.trim())
      if (action.kind === 'delete') {
        await onDelete?.(action.folder)
        if (selectedId === action.folder.id) choose(action.folder.parentId)
      }
      setAction(null)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the folder change.')
    } finally {
      setBusy(false)
    }
  }

  function actionsFor(folder: FolderRecord) {
    return <FolderActions folder={folder} create={onCreate && (() => openAction({ kind: 'create', parentId: folder.id }))}
      rename={onRename && (() => openAction({ kind: 'rename', folder }))}
      remove={onDelete && (() => openAction({ kind: 'delete', folder }))} />
  }

  function folderRow(folder: FolderRecord, depth = 0, ancestors = new Set<string>()) {
    if (ancestors.has(folder.id)) return null
    const path = new Set([...ancestors, folder.id])
    return (
      <li key={folder.id}>
        <div className="writing-folder-row" data-selected={selectedId === folder.id || undefined}
          style={{ paddingInlineStart: `${Math.min(depth, 5) * .6}rem` }}>
          <ActionButton onClick={() => choose(folder.id)} aria-pressed={selectedId === folder.id} className="writing-folder-link">
            <img src={FOLDER_ART[kind]} alt="" draggable={false} className="size-6 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{folder.name}</span>
            <span className="writing-folder-count">{counts[folder.id] ?? 0}</span>
          </ActionButton>
          {actionsFor(folder)}
        </div>
        {!!children.get(folder.id)?.length && <ul>{children.get(folder.id)?.map((child) => folderRow(child, depth + 1, path))}</ul>}
      </li>
    )
  }

  const visible = children.get(current?.id ?? null) ?? []
  const heading = action?.kind === 'create' ? (action.parentId ? 'New subfolder' : 'New folder')
    : action?.kind === 'rename' ? 'Rename folder' : 'Delete folder'

  return (
    <section aria-label="Folders" className="writing-folders">
      <div className="writing-explorer-heading">
        <h2>Folders</h2>
        <SegmentedControl value={view} onValueChange={changeView} aria-label="Folder view" className="writing-view-toggle" data-axiom-control="">
          <SegmentedControlItem value="list" aria-label="List folders" title="List folders" className="selection-tab" data-axiom-control="">
            <List aria-hidden="true" className="size-3.5" />
          </SegmentedControlItem>
          <SegmentedControlItem value="grid" aria-label="Grid folders" title="Grid folders" className="selection-tab" data-axiom-control="">
            <LayoutGrid aria-hidden="true" className="size-3.5" />
          </SegmentedControlItem>
        </SegmentedControl>
        {onCreate && <IconButton label="New folder" onClick={() => openAction({ kind: 'create', parentId: current?.id ?? null })}>
          <FolderPlus aria-hidden="true" className="size-4" />
        </IconButton>}
      </div>

      <div ref={folderContent} tabIndex={-1} className="writing-folder-content slim-scroll">
        <ActionButton aria-pressed={!current} className="writing-folder-link writing-all-folders" onClick={(event) => choose(null, event.detail === 0)}>
          <FolderOpen aria-hidden="true" className="size-4 shrink-0" />
          <span className="flex-1">All {kind}</span>
          <span className="writing-folder-count">{total}</span>
        </ActionButton>
        {view === 'list' ? (
          <ul aria-label="Folder list" className="space-y-0.5">{(children.get(null) ?? []).map((folder) => folderRow(folder))}</ul>
        ) : (
          <>
            {current && (
              <nav aria-label="Folder path" className="writing-folder-breadcrumb">
                <IconButton label="Up one folder" onClick={(event) => choose(current.parentId, event.detail === 0)}>
                  <ArrowUp aria-hidden="true" className="size-4" />
                </IconButton>
                <span className="min-w-0 flex-1 truncate" title={path.map(({ name }) => name).join(' / ')}>
                  {path.map(({ name }) => name).join(' / ')}
                </span>
                {actionsFor(current)}
              </nav>
            )}
            <ul aria-label="Folder grid" className="writing-folder-grid">
              {visible.map((folder) => (
                <li key={folder.id} className="writing-folder-tile">
                  <ActionButton className="writing-folder-tile-link" onClick={(event) => choose(folder.id, event.detail === 0)}>
                    <img src={FOLDER_ART[kind]} alt="" draggable={false} className="size-12" />
                    <span title={folder.name} className="line-clamp-2 text-xs font-medium text-fg">{folder.name}</span>
                    <span className="writing-folder-count">{pluralize(counts[folder.id] ?? 0, 'item')}</span>
                  </ActionButton>
                  {actionsFor(folder)}
                </li>
              ))}
            </ul>
            {!visible.length && <p className="px-2 py-2 text-xs text-fg-muted">{current ? 'No subfolders here.' : 'No folders yet.'}</p>}
          </>
        )}
      </div>

      {action && <Modal open label={heading} onClose={() => { if (!busy) setAction(null) }}>
        <form className="space-y-4 p-5" onSubmit={save}>
          <h2 className="text-base font-semibold">{heading}</h2>
          {action.kind === 'delete'
            ? <p className="text-sm text-fg-muted">Delete “{action.folder.name}”? Its items move to the parent folder.</p>
            : <Field label="Folder name"><Input data-axiom-autofocus="" autoFocus value={name} onChange={(event) => setName(event.target.value)} required /></Field>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button disabled={busy} onClick={() => setAction(null)}>Cancel</Button>
            <Button type="submit" variant={action.kind === 'delete' ? 'danger' : 'primary'}
              disabled={busy || (action.kind !== 'delete' && !name.trim())}>{action.kind === 'delete' ? 'Delete folder' : 'Save folder'}</Button>
          </div>
        </form>
      </Modal>}
    </section>
  )
}

//=====> Folder Actions <=====//

function FolderActions({ folder, create, rename, remove }: {
  folder: FolderRecord
  create?: () => void
  rename?: () => void
  remove?: () => void
}) {
  if (!create && !rename && !remove) return null
  const items = [
    { label: 'New subfolder', run: create, icon: FolderPlus },
    { label: 'Rename folder', run: rename, icon: Pencil },
    { label: 'Delete folder', run: remove, icon: Trash2 },
  ]

  return (
    <Menu modal={false}>
      <MenuTrigger aria-label={`Actions for ${folder.name}`} className="writing-folder-menu" data-axiom-control="">
        <MoreHorizontal aria-hidden="true" className="size-4" />
      </MenuTrigger>
      <MenuContent align="end" sideOffset={4} aria-label={`Actions for ${folder.name}`}
        className="material-dialog z-[70] min-w-36 rounded-control border border-line bg-surface/95 p-1 shadow-lg">
        {items.map(({ label, run, icon: Icon }) => run && (
          <MenuItem key={label} label={label} value={label} onSelect={run}
            className={cn('flex items-center gap-2 rounded-control px-2 py-1.5 text-xs data-highlighted:bg-surface-2', label === 'Delete folder' && 'text-danger')}>
            <Icon aria-hidden="true" className="size-3.5" /> {label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}
