/**======> Reference By Comment <======
 * ===> 01 - Categories Dialog
 */

import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Save, Trash } from 'lucide-react'
import { Button, IconButton, Input, Modal } from '@/components/ui'
import { deleteCategory, reorderCategories, saveCategory } from '@/lib/library/library-api'
import type { LibraryCategoryCount, LibraryOverview } from '@/lib/library/library-types'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/lib/library/library-display'
import { Checkbox } from '@/components/sdk-controls'

//=====> Categories Dialog <=====//

export function CategoriesDialog({
  open,
  onClose,
  overview,
  onChanged,
}: {
  open: boolean
  onClose: () => void
  overview: LibraryOverview | null
  onChanged: () => void
}) {
  const [name, setName] = useState('')
  const [appliesTo, setAppliesTo] = useState<string[]>(['movies', 'series'])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingKinds, setEditingKinds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categories = [...(overview?.categories ?? [])].sort(
    (left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name),
  )
  const kinds = (overview?.kinds ?? []).filter((kind) => kind.key !== 'anime')

  useEffect(() => {
    if (!open) {
      setEditingId(null)
      setError(null)
      setName('')
      setAppliesTo(['movies', 'series'])
    }
  }, [open])

  function toggle(list: string[], setList: (next: string[]) => void, key: string) {
    setList(list.includes(key) ? list.filter((value) => value !== key) : [...list, key])
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChanged()
    } catch (actionError) {
      setError(errorMessage(actionError))
    } finally {
      setBusy(false)
    }
  }

  async function createCategory() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Give the category a name first.')
      return
    }
    await run(async () => {
      await saveCategory({
        name: trimmed,
        appliesTo: appliesTo.length > 0 ? appliesTo : ['movies', 'series'],
        hidden: false,
      })
      setName('')
      setAppliesTo(['movies', 'series'])
    })
  }

  function startEditing(category: LibraryCategoryCount) {
    setEditingId(category.id)
    setEditingName(category.name)
    setEditingKinds(category.appliesTo)
    setError(null)
  }

  async function saveEditing(category: LibraryCategoryCount) {
    const trimmed = editingName.trim()
    if (!trimmed) {
      setError('A category name cannot be empty.')
      return
    }
    await run(async () => {
      await saveCategory({
        id: category.id,
        name: trimmed,
        appliesTo: editingKinds.length > 0 ? editingKinds : category.appliesTo,
        hidden: category.hidden,
        sortOrder: category.sortOrder,
      })
      setEditingId(null)
    })
  }

  async function toggleHidden(category: LibraryCategoryCount) {
    await run(() =>
      saveCategory({
        id: category.id,
        name: category.name,
        appliesTo: category.appliesTo,
        hidden: !category.hidden,
        sortOrder: category.sortOrder,
      }),
    )
  }

  async function move(category: LibraryCategoryCount, delta: number) {
    const index = categories.findIndex((entry) => entry.id === category.id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= categories.length) return
    const next = [...categories]
    const [row] = next.splice(index, 1)
    next.splice(target, 0, row)
    await run(() => reorderCategories(next.map((entry) => entry.id)))
  }

  async function remove(category: LibraryCategoryCount) {
    if (
      !window.confirm(
        `Delete "${category.name}"? Its ${category.count} title(s) become uncategorised; files are never touched.`,
      )
    ) {
      return
    }
    await run(() => deleteCategory(category.id))
  }

  return (
    <Modal open={open} onClose={onClose} label="Manage library categories" className="max-w-xl">
      <div className="max-h-[80vh] overflow-y-auto px-5 py-4">
        <h2 className="pe-10 font-display text-[17px] font-semibold tracking-[-0.02em] text-fg">
          Categories
        </h2>
        <p className="mt-1 pe-10 text-[11.5px] leading-5 text-fg-muted">
          Movies and Series use these data-driven groups. Renaming keeps the internal key, so saved
          filters keep working; hiding removes a category from the tree without touching titles.
        </p>

        {error ? (
          <p className="mt-3 rounded-control border border-danger/30 bg-danger/5 px-3 py-2 text-[11px] text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-4 space-y-2">
          {categories.length === 0 ? (
            <p className="rounded-control border border-line/60 bg-surface-2 px-4 py-3 text-center text-[11.5px] text-fg-subtle">
              No categories yet. Add the first one below.
            </p>
          ) : (
            categories.map((category) => (
              <div
                key={category.id}
                className={cn(
                  'rounded-control border border-line/60 bg-surface-2 px-3 py-2',
                  category.hidden && 'opacity-60',
                )}
              >
                {editingId === category.id ? (
                  <div className="space-y-2">
                    <Input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      autoFocus
                      aria-label="Category name"
                    />
                    <div className="flex flex-wrap gap-3">
                      {kinds.map((kind) => (
                        <label
                          key={kind.key}
                          className="flex items-center gap-1.5 text-[11px] text-fg-muted"
                        >
                          <Checkbox
                            checked={editingKinds.includes(kind.key)}
                            onCheckedChange={() => toggle(editingKinds, setEditingKinds, kind.key)}
                            className="size-3.5 accent-[var(--accent)]"
                          />
                          {kind.name}
                        </label>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => void saveEditing(category)}
                        disabled={busy}
                      >
                        <Save className="size-3.5" />
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        disabled={busy}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-fg">{category.name}</p>
                      <p className="text-[10px] text-fg-subtle">
                        {category.appliesTo.join(' · ') || 'all kinds'} · {category.count} title
                        {category.count === 1 ? '' : 's'}
                        {category.hidden ? ' · hidden' : ''}
                      </p>
                    </div>
                    <IconButton
                      label="Move up"
                      onClick={() => void move(category, -1)}
                      disabled={busy}
                    >
                      <ArrowUp className="size-3.5" />
                    </IconButton>
                    <IconButton
                      label="Move down"
                      onClick={() => void move(category, 1)}
                      disabled={busy}
                    >
                      <ArrowDown className="size-3.5" />
                    </IconButton>
                    <IconButton
                      label={category.hidden ? 'Show category' : 'Hide category'}
                      onClick={() => void toggleHidden(category)}
                      disabled={busy}
                    >
                      {category.hidden ? (
                        <Eye className="size-3.5" />
                      ) : (
                        <EyeOff className="size-3.5" />
                      )}
                    </IconButton>
                    <IconButton
                      label="Rename category"
                      onClick={() => startEditing(category)}
                      disabled={busy}
                    >
                      <Pencil className="size-3.5" />
                    </IconButton>
                    <IconButton
                      label="Delete category"
                      onClick={() => void remove(category)}
                      disabled={busy}
                      className="hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash className="size-3.5" />
                    </IconButton>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="mt-5 rounded-control border border-line bg-surface px-3 py-3">
          <p className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
            New category
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void createCategory()
              }}
              placeholder="Documentaries, K-Drama, Cartoons…"
              aria-label="New category name"
            />
            <Button
              variant="primary"
              onClick={() => void createCategory()}
              disabled={busy || !name.trim()}
            >
              <Plus className="size-3.5" />
              Add
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-3">
            {kinds.map((kind) => (
              <label
                key={kind.key}
                className="flex items-center gap-1.5 text-[11px] text-fg-muted"
              >
                <Checkbox
                  checked={appliesTo.includes(kind.key)}
                  onCheckedChange={() => toggle(appliesTo, setAppliesTo, kind.key)}
                  className="size-3.5 accent-[var(--accent)]"
                />
                {kind.name}
              </label>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="text-[10px] text-fg-subtle">Reordering saves automatically.</p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
