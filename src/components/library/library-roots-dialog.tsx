/**======> Reference By Comment <======
 * ===> 01 - Scan Roots Dialog
 */

import { useState } from 'react'
import { FolderSearch, HardDrive, Plus, Trash } from 'lucide-react'
import { Button, Field, IconButton, Input, Modal, Select } from '@/components/ui'
import { deleteScanRoot, saveScanRoot } from '@/lib/library/library-api'
import { pickMediaFolder } from '@/lib/library/library-scan'
import type {
  LibraryCategoryCount,
  LibraryOverview,
  ScanRoot,
  ScanRootKind,
  ScanRunSummary,
} from '@/lib/library/library-types'
import { cn, formatRelative } from '@/lib/utils'
import { KIND_OPTIONS, errorMessage } from '@/lib/library/library-display'

//=====> Scan Roots Dialog <=====//

export function RootsDialog({
  open,
  onClose,
  overview,
  runs,
  onChanged,
}: {
  open: boolean
  onClose: () => void
  overview: LibraryOverview | null
  runs: ScanRunSummary[]
  onChanged: () => void
}) {
  const [path, setPath] = useState('')
  const [kind, setKind] = useState<ScanRootKind>('series')
  const [categoryId, setCategoryId] = useState('')
  const [depth, setDepth] = useState(0)
  const [genreLevel, setGenreLevel] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categories = (overview?.categories ?? []).filter((category) => !category.hidden)
  const applicable = categories.filter(
    (category) => kind !== 'auto' && category.appliesTo.includes(kind),
  )

  function categoryCount(category: LibraryCategoryCount): number {
    return category.byKind[kind] ?? 0
  }

  async function chooseFolder() {
    const folder = await pickMediaFolder()
    if (folder) setPath(folder)
  }

  async function addRoot() {
    if (!path.trim()) {
      setError('Choose a folder first.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await saveScanRoot({
        path: path.trim(),
        kind,
        categoryId: categoryId || null,
        depth,
        genreLevel,
      })
      setPath('')
      setCategoryId('')
      setDepth(0)
      setGenreLevel(0)
      onChanged()
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setBusy(false)
    }
  }

  async function removeRoot(root: ScanRoot) {
    setBusy(true)
    setError(null)
    try {
      await deleteScanRoot(root.id)
      onChanged()
    } catch (removeError) {
      setError(errorMessage(removeError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} label="Scan roots" className="max-w-2xl">
      <div className="max-h-[82vh] overflow-y-auto px-5 py-4">
        <h2 className="pe-10 font-display text-[17px] font-semibold tracking-[-0.02em] text-fg">
          Scan roots
        </h2>
        <p className="mt-1 pe-10 text-[11.5px] leading-5 text-fg-muted">
          Each root tells the scanner what kind of media a folder holds and which category its files
          belong to. Folder names can still override the category.
        </p>

        <div className="mt-3 space-y-1">
          {(overview?.roots ?? []).length === 0 ? (
            <p className="rounded-control border border-line border-dashed px-4 py-3 text-center text-[11.5px] text-fg-subtle">
              No roots yet. Add the folders your media lives in.
            </p>
          ) : (
            overview?.roots.map((root) => {
              const category = categories.find((entry) => entry.id === root.categoryId)
              return (
                <div
                  key={root.id}
                  className="flex items-center gap-2 rounded border border-line/60 bg-surface-2 px-2.5 py-2"
                >
                  <HardDrive className="size-3.5 shrink-0 text-fg-subtle" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[10px] text-fg-muted" title={root.path}>
                      {root.path}
                    </p>
                    <p className="mt-0.5 text-[9.5px] text-fg-subtle">
                      {root.kind}
                      {category ? ` · ${category.name}` : ''} · depth {root.depth <= 0 ? 'full' : root.depth} · genre {root.genreLevel <= 0 ? 'auto' : `level ${root.genreLevel}`}
                      {root.lastScanAt ? ` · scanned ${formatRelative(root.lastScanAt)}` : ''}
                    </p>
                  </div>
                  <IconButton
                    label={`Remove ${root.path}`}
                    onClick={() => void removeRoot(root)}
                    disabled={busy}
                  >
                    <Trash className="size-3.5" />
                  </IconButton>
                </div>
              )
            })
          )}
        </div>

        <div className="mt-4 rounded border border-line bg-surface-2 p-3">
          <p className="text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
            Add a root
          </p>
          <div className="mt-2 flex gap-2">
            <Input
              value={path}
              readOnly
              placeholder="Choose a folder…"
              aria-label="Root folder"
              controlSize="sm" className="font-mono text-[10.5px]"
            />
            <Button variant="secondary" size="sm" onClick={() => void chooseFolder()}>
              <FolderSearch className="size-3.5" />
              Browse
            </Button>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <Field label="Kind">
              <Select
                value={kind}
                onValueChange={(selectedValue) => {
                  setKind(selectedValue as ScanRootKind)
                  setCategoryId('')
                }}
                controlSize="sm" className="text-[11.5px]"
              >
                {KIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Default category">
              <Select
                value={categoryId}
                onValueChange={(selectedValue) => setCategoryId(selectedValue)}
                controlSize="sm" className="text-[11.5px]"
                disabled={applicable.length === 0}
              >
                <option value="">Detect per folder</option>
                {applicable.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name} ({categoryCount(category)})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Depth (0 = full)">
              <Input
                type="number"
                min={0}
                max={12}
                value={depth}
                onChange={(event) => setDepth(Number(event.target.value))}
                controlSize="sm" className="text-[11.5px]"
              />
            </Field>
            <Field label="Genre level (0 = auto)">
              <Input
                type="number"
                min={0}
                max={12}
                value={genreLevel}
                onChange={(event) => setGenreLevel(Number(event.target.value))}
                controlSize="sm" className="text-[11.5px]"
              />
            </Field>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[10px] text-fg-subtle">
              Depth 0 scans the whole tree; a positive depth stops earlier.
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void addRoot()}
              disabled={busy || !path.trim()}
            >
              <Plus className="size-3.5" />
              Add root
            </Button>
          </div>
        </div>

        {error ? (
          <div className="mt-3 rounded border border-danger/30 bg-danger/5 px-3 py-2 text-[11.5px] text-danger">
            {error}
          </div>
        ) : null}

        {runs.length > 0 ? (
          <div className="mt-4">
            <p className="mb-1.5 text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
              Recent runs
            </p>
            <div className="space-y-1">
              {runs.slice(0, 5).map((run) => (
                <div
                  key={run.id}
                  className="flex items-center gap-2 rounded border border-line/60 px-2.5 py-1.5 text-[10px] text-fg-subtle"
                >
                  <span className={cn('size-1.5 rounded-full', run.status === 'ok' ? 'bg-emerald-400' : 'bg-amber-400')} />
                  <span>{run.finishedAt ? formatRelative(run.finishedAt) : run.startedAt}</span>
                  <span className="ms-auto tabular-nums">
                    {run.itemCount} titles · {run.copyCount} files
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
