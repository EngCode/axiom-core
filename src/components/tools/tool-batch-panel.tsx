/**======> Reference By Comment <======
 * ===> 01 - Image Batch Queue
 */

import { Download, Loader2, X } from 'lucide-react'
import { Button, Card, CardHeader } from '@/components/ui'
import { stripExtension, type BatchEntry, type BatchResult } from '@/lib/tools/image-processing'
import { cn } from '@/lib/utils'
import { ActionButton, Checkbox, TextControl } from '@/components/sdk-controls'

//=====> Image Batch Queue <=====//

interface ToolBatchPanelProps {
  batch: BatchEntry[]
  batchResults: Record<string, BatchResult>
  selected: ReadonlySet<string>
  activeId: string | null
  batchProgress: { done: number; total: number } | null
  busy: boolean
  batchBusy: boolean
  paletteMode: boolean
  onAdd: (files: FileList | null) => void
  onUse: (entry: BatchEntry) => void
  onRemove: (id: string) => void
  onToggle: (id: string) => void
  onApply: () => void
  onDownloadAll: () => void
}

export function ToolBatchPanel({
  batch, batchResults, selected, activeId, batchProgress, busy, batchBusy, paletteMode,
  onAdd, onUse, onRemove, onToggle, onApply, onDownloadAll,
}: ToolBatchPanelProps) {
  return (
    <Card>
      <CardHeader
        title="Batch"
        hint={
          batchProgress
            ? `processing ${batchProgress.done}/${batchProgress.total}`
            : `${batch.length} image${batch.length === 1 ? '' : 's'}`
        }
        action={
          <label className="cursor-pointer text-[10.5px] text-accent underline decoration-accent/30 underline-offset-2">
            Add images
            <TextControl
              type="file"
              accept="image/*"
              disabled={busy}
              multiple
              className="sr-only"
              onChange={(event) => {
                onAdd(event.target.files)
                event.target.value = ''
              }}
            />
          </label>
        }
      />

      <div className="space-y-1.5 px-3 pb-3">
        {batch.map((entry) => {
          const produced = batchResults[entry.id]
          const included = selected.has(entry.id)
          return (
            <div
              key={entry.id}
              className={cn(
                'flex items-center gap-2 rounded-control border px-2 py-1.5 text-[11px] transition-colors',
                entry.id === activeId
                  ? 'border-accent/40 bg-accent/5'
                  : 'border-line/70 bg-surface-2/40',
              )}
            >
              <Checkbox
                checked={included}
                disabled={busy}
                onCheckedChange={() => onToggle(entry.id)}
                aria-label={`Include ${entry.name}`}
                className="size-3.5 shrink-0 accent-[var(--accent)]"
              />
              <ActionButton
                type="button"
                disabled={busy}
                onClick={() => onUse(entry)}
                aria-label={`Edit ${entry.name}`}
                className="size-9 shrink-0 overflow-hidden rounded-control border border-line bg-surface-2"
              >
                <img src={entry.source} alt="" className="size-full object-cover" />
              </ActionButton>
              <ActionButton
                type="button"
                disabled={busy}
                onClick={() => onUse(entry)}
                className="min-w-0 flex-1 truncate text-start text-fg-muted transition-colors hover:text-fg"
                title={entry.name}
              >
                {entry.name}
              </ActionButton>
              <span className="shrink-0 text-[10px] text-fg-subtle tabular-nums">
                {entry.width} × {entry.height}
              </span>
              {produced ? (
                produced.error ? (
                  <span role="status" className="max-w-40 text-[10px] text-danger" title={produced.error}>
                    {produced.error}
                  </span>
                ) : produced.dataUrl ? (
                  <a
                    href={produced.dataUrl}
                    download={`${stripExtension(entry.name)}-axiom.${produced.extension}`}
                    aria-label={`Download ${entry.name}`}
                    title="Download result"
                    className="grid size-6 shrink-0 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
                  >
                    <Download className="size-3" />
                  </a>
                ) : (
                  <span className="shrink-0 text-[10px] text-ok">
                    {produced.palette?.length ?? 0} colours
                  </span>
                )
              ) : null}
              <ActionButton
                type="button"
                aria-label={`Remove ${entry.name}`}
                title="Remove from batch"
                disabled={busy}
                onClick={() => onRemove(entry.id)}
                className="grid size-6 shrink-0 place-items-center rounded text-fg-subtle transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <X className="size-3" />
              </ActionButton>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5">
        <Button
          variant="primary"
          size="sm"
          onClick={() => onApply()}
          disabled={busy || !selected.size}
        >
          {batchBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {paletteMode ? 'Extract from selected' : 'Apply to selected'}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onDownloadAll}
          disabled={!Object.values(batchResults).some((entry) => entry.dataUrl)}
        >
          <Download className="size-3.5" />
          Download all
        </Button>
        <span className="ms-auto text-[10.5px] text-fg-subtle">
          {selected.size} of {batch.length} selected
        </span>
      </div>
    </Card>
  )
}
