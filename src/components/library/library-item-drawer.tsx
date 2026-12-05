/**======> Reference By Comment <======
 * ===> 01 - Item Drawer
 */

import { useEffect, useId, useState } from 'react'
import { ImagePlus, LoaderCircle, Save, X } from 'lucide-react'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { pickMediaCover, removeMediaCover } from '@/lib/library/covers'
import { loadLibraryItem, setLibraryCover, updateLibraryItem } from '@/lib/library/library-api'
import type { LibraryCategoryCount, LibraryItemDetail, LibraryOverview } from '@/lib/library/library-types'
import { cn } from '@/lib/utils'
import { PosterArt } from './library-tile'
import { STATUS_OPTIONS, errorMessage, formatBytes } from '@/lib/library/library-display'
import { Textarea } from '@/components/sdk-controls'

//=====> Item Drawer <=====//

export function ItemDrawer({
  itemId,
  categories,
  genres,
  onClose,
  onChanged,
}: {
  itemId: string | null
  categories: LibraryCategoryCount[]
  genres: LibraryOverview['genres']
  onClose: () => void
  onChanged: () => void
}) {
  const [detail, setDetail] = useState<LibraryItemDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftStatus, setDraftStatus] = useState('acquired')
  const [draftRating, setDraftRating] = useState('')
  const [draftNotes, setDraftNotes] = useState('')
  const [draftCategory, setDraftCategory] = useState('')
  const [draftGenre, setDraftGenre] = useState('')
  const genreList = useId()
  const categoryKey = categories.find(({ id }) => id === draftCategory)?.key
  const genreSuggestions = genres.filter(({ kind, category }) => kind === detail?.item.kindKey && category === categoryKey)

  useEffect(() => {
    if (!itemId) {
      setDetail(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    loadLibraryItem(itemId)
      .then((next) => {
        if (!cancelled) setDetail(next)
      })
      .catch((loadError) => {
        if (!cancelled) setError(errorMessage(loadError))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [itemId])

  useEffect(() => {
    if (!detail) return
    setDraftStatus(detail.item.status)
    setDraftRating(detail.rating === null ? '' : String(detail.rating))
    setDraftNotes(detail.notes)
    setDraftCategory(detail.item.categoryId ?? '')
    setDraftGenre(detail.item.genre ?? '')
  }, [detail])

  async function assignCover() {
    if (!detail) return
    setBusy(true)
    setError(null)
    try {
      const path = await pickMediaCover()
      if (!path) return
      await setLibraryCover(detail.item.id, path)
      setDetail(await loadLibraryItem(detail.item.id))
      onChanged()
    } catch (coverError) {
      setError(errorMessage(coverError))
    } finally {
      setBusy(false)
    }
  }

  async function clearCover() {
    if (!detail?.item.coverPath) return
    setBusy(true)
    setError(null)
    try {
      await removeMediaCover(detail.item.coverPath).catch(() => {})
      await setLibraryCover(detail.item.id, null)
      setDetail(await loadLibraryItem(detail.item.id))
      onChanged()
    } catch (coverError) {
      setError(errorMessage(coverError))
    } finally {
      setBusy(false)
    }
  }

  async function saveEdits() {
    if (!detail) return
    setBusy(true)
    setError(null)
    try {
      const rating = draftRating.trim()
      await updateLibraryItem(detail.item.id, {
        status: draftStatus,
        rating: rating === '' ? undefined : Number(rating),
        clearRating: rating === '',
        notes: draftNotes,
        categoryId: draftCategory,
        genre: draftGenre,
      })
      setDetail(await loadLibraryItem(detail.item.id))
      onChanged()
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setBusy(false)
    }
  }

  function resetEdits() {
    if (!detail) return
    setDraftStatus(detail.item.status)
    setDraftRating(detail.rating === null ? '' : String(detail.rating))
    setDraftNotes(detail.notes)
    setDraftCategory(detail.item.categoryId ?? '')
    setDraftGenre(detail.item.genre ?? '')
    setError(null)
  }

  const card = detail?.item
  const applicableCategories = categories.filter(
    (category) => !card || category.appliesTo.includes(card.kindKey),
  )

  return (
    <Modal open={itemId !== null} onClose={onClose} label="Library item" className="max-w-3xl">
      <div className="max-h-[82vh] overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-[12px] text-fg-subtle">
            <LoaderCircle className="size-4 animate-spin" />
            Loading item…
          </div>
        ) : !card ? (
          <div className="px-6 py-16 text-center text-[12px] text-fg-subtle">
            {error ?? 'This item is no longer in the library.'}
          </div>
        ) : (
          <>
            <div className="flex gap-4 border-b border-line p-5 pe-12">
              <div className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-control border border-line bg-surface-2">
                <PosterArt path={card.coverPath} title={card.title} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
                  {card.categoryName ?? card.kindKey}
                </p>
                <h2 className="mt-1 font-display text-[19px] leading-tight font-semibold tracking-[-0.02em] text-fg">
                  {card.title}
                </h2>
                <p className="mt-1 text-[11.5px] text-fg-muted">
                  {[
                    card.year,
                    card.status.replace('_', ' '),
                    detail.rating === null ? null : `★ ${detail.rating}/10`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {detail.originalTitle ? (
                  <p className="mt-0.5 truncate text-[11px] text-fg-subtle">{detail.originalTitle}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void assignCover()} disabled={busy}>
                    <ImagePlus className="size-3.5" />
                    {card.coverPath ? 'Change poster' : 'Add poster'}
                  </Button>
                  {card.coverPath ? (
                    <Button size="sm" variant="ghost" onClick={() => void clearCover()} disabled={busy}>
                      <X className="size-3.5" />
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            {error ? (
              <div className="border-b border-danger/25 bg-danger/5 px-5 py-2 text-[11.5px] text-danger">
                {error}
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-px border-b border-line bg-line/50 sm:grid-cols-4">
              {[
                { label: 'Seasons', value: card.seasonCount },
                { label: 'Episodes', value: card.episodeCount },
                { label: 'Files', value: card.copyCount },
                { label: 'Size', value: formatBytes(card.totalSizeBytes) },
              ].map((stat) => (
                <div key={stat.label} className="bg-surface px-4 py-2.5">
                  <p className="text-[9.5px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 text-[14px] font-semibold text-fg tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>

            {detail.seasons.length > 0 ? (
              <div className="border-b border-line px-5 py-3">
                <p className="mb-2 text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
                  Seasons
                </p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {detail.seasons.map((season) => (
                    <div
                      key={`${season.number}-${season.label}`}
                      className="flex items-center gap-2 rounded border border-line/60 bg-surface-2 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-medium text-fg">{season.label}</span>
                      <span className="ms-auto text-[10px] text-fg-subtle tabular-nums">
                        {season.episodeCount} eps · {formatBytes(season.totalSizeBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="px-5 py-3">
              <p className="mb-2 text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
                Files
              </p>
              <div className="max-h-56 space-y-1 overflow-y-auto pe-1">
                {detail.copies.map((copy) => (
                  <div key={copy.id} className="rounded border border-line/60 bg-surface-2 px-2.5 py-1.5">
                    <div className="flex items-center gap-2 text-[10px] text-fg-subtle">
                      {copy.season ? <span>{copy.season}</span> : null}
                      {copy.episode !== null ? <span>Episode {copy.episode}</span> : null}
                      <span className="ms-auto shrink-0">{formatBytes(copy.sizeBytes ?? 0)}</span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[9.5px] text-fg-muted" title={copy.relPath}>
                      {copy.volumeLabel ? `${copy.volumeLabel} · ` : ''}
                      {copy.relPath}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-line px-5 py-3">
              <p className="mb-2 text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
                Edit details
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Status">
                  <Select
                    value={draftStatus}
                    onValueChange={(selectedValue) => setDraftStatus(selectedValue)}
                    controlSize="sm" className="text-[11.5px]"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Rating">
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    value={draftRating}
                    onChange={(event) => setDraftRating(event.target.value)}
                    placeholder="0–10"
                    controlSize="sm" className="text-[11.5px]"
                  />
                </Field>
                <Field label="Genre">
                  <Input aria-label="Genre" list={genreList} value={draftGenre}
                    onChange={(event) => setDraftGenre(event.target.value)} placeholder="Optional" maxLength={80} />
                  <datalist id={genreList}>
                    {genreSuggestions.map(({ name }) => <option key={name} value={name} />)}
                  </datalist>
                </Field>
                <Field label="Category">
                  <Select
                    value={draftCategory}
                    onValueChange={(selectedValue) => setDraftCategory(selectedValue)}
                    controlSize="sm" className="text-[11.5px]"
                  >
                    <option value="">Uncategorised</option>
                    {applicableCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Notes" className="mt-3">
                <Textarea
                  value={draftNotes}
                  onChange={(event) => setDraftNotes(event.target.value)}
                  rows={3}
                  placeholder="Where it came from, subtitle notes, what to watch next…"
                  className={cn(
                    'w-full resize-y rounded-control border border-line bg-surface-2 px-3 py-2',
                    'text-[12px] leading-5 text-fg transition-colors outline-none',
                    'placeholder:text-fg-subtle hover:border-line-strong focus:border-accent/60 focus:ring-2 focus:ring-accent/20',
                  )}
                />
              </Field>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => void saveEdits()} disabled={busy}>
                  <Save className="size-3.5" />
                  Save changes
                </Button>
                <Button size="sm" variant="ghost" onClick={resetEdits} disabled={busy}>
                  Reset
                </Button>
                {busy ? <LoaderCircle className="size-3.5 animate-spin text-fg-subtle" /> : null}
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
