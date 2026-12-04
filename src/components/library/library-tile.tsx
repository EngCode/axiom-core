/**======> Reference By Comment <======
 * ===> 01 - Poster & Library Tile
 */

import { memo, useState } from 'react'
import { coverSrc } from '@/lib/library/covers'
import type { LibraryCard } from '@/lib/library/library-types'
import { formatBytes } from '@/lib/library/library-display'
import { ActionButton } from '@/components/sdk-controls'

//=====> Poster & Library Tile <=====//

function itemCounts(card: LibraryCard): string {
  const bits: string[] = []
  if (card.seasonCount > 0) {
    bits.push(`${card.seasonCount} ${card.seasonCount === 1 ? 'season' : 'seasons'}`)
  }
  if (card.episodeCount > 0) {
    bits.push(`${card.episodeCount} ${card.episodeCount === 1 ? 'episode' : 'episodes'}`)
  }
  if (bits.length === 0 && card.copyCount > 1) {
    bits.push(`${card.copyCount} copies`)
  }
  return bits.join(' · ')
}

export function PosterArt({ path, title }: { path: string | null; title: string }) {
  const [failed, setFailed] = useState(false)

  if (!path || failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,#2a1d24,#0e1013_70%)]">
        <span className="text-[34px] font-semibold tracking-[-0.06em] text-fg-subtle/30">
          {title.slice(0, 1).toUpperCase()}
        </span>
      </div>
    )
  }

  return (
    <img
      src={coverSrc(path)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  )
}

export const LibraryTile = memo(function LibraryTile({
  card,
  onOpen,
}: {
  card: LibraryCard
  onOpen: (id: string) => void
}) {
  const meta = itemCounts(card)

  return (
    <ActionButton
      type="button"
      onClick={() => onOpen(card.id)}
      className="material-panel group overflow-hidden rounded-card border border-line bg-surface/90 text-start transition-colors hover:border-line-strong"
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-surface-2">
        <PosterArt path={card.coverPath} title={card.title} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/5 to-transparent" />

        <span className="absolute top-2 start-2 rounded-full border border-white/10 bg-black/55 px-2 py-0.5 text-[9px] font-medium tracking-[0.08em] text-white/75 uppercase backdrop-blur-sm">
          {card.categoryName ?? card.kindKey}
        </span>

        <div className="absolute inset-x-0 bottom-0 p-3">
          <p className="truncate text-[13px] font-medium text-white" title={card.title}>
            {card.title}
          </p>
          <p className="mt-0.5 truncate text-[9.5px] text-white/55">
            {[card.year, meta].filter(Boolean).join(' · ') || card.status}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-line/70 px-3 py-2">
        <p className="min-w-0 flex-1 truncate text-[10px] text-fg-subtle">
          {meta || `${card.copyCount} ${card.copyCount === 1 ? 'file' : 'files'}`}
        </p>
        <p className="shrink-0 text-[9.5px] text-fg-subtle tabular-nums">
          {formatBytes(card.totalSizeBytes)}
        </p>
      </div>
    </ActionButton>
  )
})
