/**======> Reference By Comment <======
 * ===> 01 - Library Page
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Files, HardDrive, Library, RefreshCw, Search, Tags } from 'lucide-react'
import { LibraryCategories, type LibrarySelection } from '@/components/library/library-tree'
import { StatisticCard } from '@/components/statistic-card'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Select,
} from '@/components/ui'
import { loadLibraryOverview, loadRecentRuns, queryLibrary, clearLibrary } from '@/lib/library/library-api'
import type { LibraryOverview, LibraryPage, LibrarySort, ScanRunSummary } from '@/lib/library/library-types'
import { isTauri } from '@/lib/tauri'
import { cn } from '@/lib/utils'
import { CategoriesDialog } from '@/components/library/library-categories-dialog'
import { ItemDrawer } from '@/components/library/library-item-drawer'
import { RebuildDialog } from '@/components/library/library-rebuild-dialog'
import { RootsDialog } from '@/components/library/library-roots-dialog'
import { LibraryTile } from '@/components/library/library-tile'
import { STATUS_OPTIONS, errorMessage, formatBytes } from '@/lib/library/library-display'

//=====> Library Page <=====//

const PAGE_SIZE = 60

export default function LibraryPage() {
  const [overview, setOverview] = useState<LibraryOverview | null>(null)
  const [runs, setRuns] = useState<ScanRunSummary[]>([])
  const [selection, setSelection] = useState<LibrarySelection>({ kind: null, category: null })
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sort, setSort] = useState<LibrarySort>('title')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [pageData, setPageData] = useState<LibraryPage | null>(null)
  const [pageLoading, setPageLoading] = useState(false)
  const [overviewError, setOverviewError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<string | null>(null)
  const [rebuildOpen, setRebuildOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState<string | null>(null)
  const [clearBackup, setClearBackup] = useState<string | null>(null)
  const [rootsOpen, setRootsOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const requestId = useRef(0)

  const refreshOverview = useCallback(async () => {
    try {
      const [next, recent] = await Promise.all([loadLibraryOverview(), loadRecentRuns()])
      setOverview(next)
      setRuns(recent)
      setOverviewError(null)
    } catch (loadError) {
      setOverviewError(errorMessage(loadError))
    }
  }, [])

  useEffect(() => {
    if (!isTauri()) return
    void refreshOverview()
  }, [refreshOverview])

  // Debounce typing so a 4,500-title library is never queried per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!isTauri()) return
    const id = ++requestId.current
    setPageLoading(true)
    setPageError(null)
    queryLibrary({
      kind: selection.kind,
      category: selection.category,
      genre: selection.genre,
      status: status || null,
      search: debouncedSearch || null,
      sort,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((next) => {
        if (id === requestId.current) setPageData(next)
      })
      .catch((loadError) => {
        if (id === requestId.current) setPageError(errorMessage(loadError))
      })
      .finally(() => {
        if (id === requestId.current) setPageLoading(false)
      })
  }, [selection, status, debouncedSearch, sort, page])

  function select(next: LibrarySelection) {
    setSelection(next)
    setPage(1)
  }

  function refreshGrid() {
    const id = ++requestId.current
    setPageLoading(true)
    queryLibrary({
      kind: selection.kind,
      category: selection.category,
      genre: selection.genre,
      status: status || null,
      search: debouncedSearch || null,
      sort,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((next) => {
        if (id === requestId.current) setPageData(next)
      })
      .catch((loadError) => {
        if (id === requestId.current) setPageError(errorMessage(loadError))
      })
      .finally(() => {
        if (id === requestId.current) setPageLoading(false)
      })
  }

  const items = pageData?.items ?? []
  const totalItems = overview?.totalItems ?? 0
  const hasRoots = (overview?.roots.length ?? 0) > 0
  async function confirmClear() {
    setClearing(true)
    setClearError(null)
    try {
      setClearBackup(await clearLibrary())
      setClearOpen(false)
      setSelectedItem(null)
      await refreshOverview()
      refreshGrid()
    } catch (error) {
      setClearError(errorMessage(error))
    } finally {
      setClearing(false)
    }
  }

  const emptyLibrary = totalItems === 0

  return (
    <div className="material-stack animate-fade-in">
      <PageHeader
        eyebrow="Personal"
        title="Library"
        description="Every film and series you own, grouped once per title with its seasons and episode counts."
        actions={
          <>
            <IconButton
              label="Refresh library"
              onClick={() => {
                void refreshOverview()
                refreshGrid()
              }}
            >
              <RefreshCw className="size-4" />
            </IconButton>
            <Button variant="secondary" disabled={emptyLibrary || clearing} onClick={() => {
              setClearError(null)
              setClearOpen(true)
            }}>
              Clear Library
            </Button>
            <Button variant="secondary" onClick={() => setCategoriesOpen(true)}>
              <Tags className="size-3.5" />
              Categories
            </Button>
            <Button variant="secondary" onClick={() => setRootsOpen(true)}>
              <HardDrive className="size-3.5" />
              Roots
            </Button>
            <Button
              variant="primary"
              onClick={() => (hasRoots ? setRebuildOpen(true) : setRootsOpen(true))}
            >
              <RefreshCw className="size-3.5" />
              Rebuild
            </Button>
          </>
        }
      />

      {overviewError ? (
        <Card className="border-danger/30 bg-danger/5 px-4 py-2.5 text-[11.5px] text-danger">
          {overviewError}
        </Card>
      ) : null}

      <section aria-label="Library statistics" className="statistic-grid grid md:grid-cols-3">
        <StatisticCard label="Titles" value={overview?.totalItems ?? 0} icon={<Library className="size-4" />}
          chart={{ label: 'Indexed titles by media kind', distribution: true, points: overview?.kinds.map(({ name, count }) => ({ label: name, value: count })) ?? [] }} />
        <StatisticCard label="Files" value={overview?.totalCopies ?? 0} icon={<Files className="size-4" />} tone="info"
          chart={{ label: 'Indexed files by volume', distribution: true, points: overview?.volumes.map(({ label, copyCount }) => ({ label, value: copyCount })) ?? [] }} />
        <StatisticCard label="Size" value={formatBytes(overview?.totalSizeBytes ?? 0)} icon={<HardDrive className="size-4" />} tone="success"
          chart={{ label: 'Indexed bytes by volume', distribution: true, points: overview?.volumes.map(({ label, totalSizeBytes }) => ({ label, value: totalSizeBytes })) ?? [] }} />
      </section>

      {emptyLibrary ? (
        <Card>
          <EmptyState
            icon={<Library className="size-4" />}
            title="Nothing indexed yet"
            description={
              hasRoots
                ? 'Rebuild the library to scan your roots. A dry run shows what will be imported first.'
                : 'Add the folders your media lives in, then rebuild. Paths are stored relative to each drive.'
            }
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => (hasRoots ? setRebuildOpen(true) : setRootsOpen(true))}
              >
                {hasRoots ? 'Rebuild library' : 'Add a root'}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[230px_minmax(0,1fr)]">
          <div className="space-y-3">
            {overview ? (
              <LibraryCategories overview={overview} selection={selection} onSelect={select} />
            ) : (
              <Card className="h-24 animate-pulse" />
            )}
            {overview && overview.volumes.length > 0 ? (
              <Card>
                <CardHeader title="Volumes" hint={`${overview.volumes.length}`} />
                <div className="divide-y divide-line/60 border-t border-line">
                  {overview.volumes.map((volume) => (
                    <div key={volume.id} className="flex items-center gap-2 px-3 py-1.5 text-[10.5px]">
                      <HardDrive className="size-3 shrink-0 text-fg-subtle" />
                      <span className="font-medium text-fg">{volume.label}</span>
                      <span className="ms-auto text-fg-subtle tabular-nums">{volume.itemCount}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>

          <div className="space-y-3">
            <Card className="flex flex-wrap items-center gap-2 p-2.5">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search titles or paths…"
                  aria-label="Search library"
                  controlSize="sm" className="ps-8 text-[12px]"
                />
              </div>
              <Select
                value={sort}
                onValueChange={(selectedValue) => {
                  setSort(selectedValue as LibrarySort)
                  setPage(1)
                }}
                aria-label="Sort library"
                controlSize="sm" className="w-32 text-[11.5px]"
              >
                <option value="title">Title</option>
                <option value="recent">Recently updated</option>
                <option value="size">Largest</option>
                <option value="episodes">Most episodes</option>
              </Select>
              <Select
                value={status}
                onValueChange={(selectedValue) => {
                  setStatus(selectedValue)
                  setPage(1)
                }}
                aria-label="Filter by status"
                controlSize="sm" className="w-32 text-[11.5px]"
              >
                <option value="">Any status</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Card>

            {pageError ? (
              <Card className="border-danger/30 bg-danger/5 px-4 py-2.5 text-[11.5px] text-danger">
                {pageError}
              </Card>
            ) : null}

            {pageLoading && !pageData ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index} className="aspect-[2/3] animate-pulse rounded-card bg-surface-2" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <Card className="px-4 py-10 text-center text-[11.5px] text-fg-subtle">
                No titles match this category or search.
              </Card>
            ) : (
              <div
                className={cn(
                  'grid gap-3 transition-opacity sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4',
                  pageLoading && 'opacity-60',
                )}
              >
                {items.map((card) => (
                  <LibraryTile key={card.id} card={card} onOpen={setSelectedItem} />
                ))}
              </div>
            )}

            {pageData && pageData.pageCount > 1 ? (
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-[10.5px] text-fg-subtle tabular-nums">
                  {pageData.total.toLocaleString()} titles · page {pageData.page} of{' '}
                  {pageData.pageCount}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={pageData.page <= 1}
                  >
                    <ChevronLeft className="size-3.5" />
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPage((current) => current + 1)}
                    disabled={pageData.page >= pageData.pageCount}
                  >
                    Next
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      <ItemDrawer
        itemId={selectedItem}
        categories={overview?.categories ?? []}
        genres={overview?.genres ?? []}
        onClose={() => setSelectedItem(null)}
        onChanged={() => {
          refreshGrid()
          void refreshOverview()
        }}
      />

      {clearBackup && <p role="status" className="text-sm text-fg-muted">Library backup saved to {clearBackup}</p>}

      <Modal open={clearOpen} label="Clear Library" onClose={() => { if (!clearing) setClearOpen(false) }}>
        <div className="space-y-3 p-5">
          <h2 className="font-semibold">Clear Library?</h2>
          <p className="text-sm text-fg-muted">
            Back up the catalog and artwork, then clear the indexed titles, artwork, and watch progress.
            Your scan roots and media files stay available for a rebuild.
          </p>
          {clearError && <p role="alert" className="text-sm text-danger">{clearError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={clearing} onClick={() => setClearOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={clearing} onClick={() => void confirmClear()}>
              {clearing ? 'Clearing…' : 'Back up and clear'}
            </Button>
          </div>
        </div>
      </Modal>

      <RebuildDialog
        open={rebuildOpen}
        onClose={() => setRebuildOpen(false)}
        onFinished={() => {
          void refreshOverview()
          refreshGrid()
        }}
      />

      <RootsDialog
        open={rootsOpen}
        onClose={() => setRootsOpen(false)}
        overview={overview}
        runs={runs}
        onChanged={() => void refreshOverview()}
      />

      <CategoriesDialog
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        overview={overview}
        onChanged={() => {
          void refreshOverview()
          refreshGrid()
        }}
      />
    </div>
  )
}
