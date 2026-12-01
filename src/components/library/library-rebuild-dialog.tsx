/**======> Reference By Comment <======
 * ===> 01 - Rebuild Dialog
 */

import { useEffect, useState } from 'react'
import { CircleCheckBig, LoaderCircle, RefreshCw, Search, TriangleAlert } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import { previewLibraryRebuild, rebuildLibrary } from '@/lib/library/library-api'
import type { ImportSummary, RebuildPreview } from '@/lib/library/library-types'
import { cn } from '@/lib/utils'
import { errorMessage, formatBytes } from '@/lib/library/library-display'

//=====> Rebuild Dialog <=====//

type RebuildStep = 'confirm' | 'preview' | 'running' | 'done'

export function RebuildDialog({
  open,
  onClose,
  onFinished,
}: {
  open: boolean
  onClose: () => void
  onFinished: () => void
}) {
  const [step, setStep] = useState<RebuildStep>('confirm')
  const [preview, setPreview] = useState<RebuildPreview | null>(null)
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setStep('confirm')
      setPreview(null)
      setSummary(null)
      setBusy(false)
      setError(null)
    }
  }, [open])

  async function runPreview() {
    setBusy(true)
    setError(null)
    try {
      setPreview(await previewLibraryRebuild())
      setStep('preview')
    } catch (previewError) {
      setError(errorMessage(previewError))
    } finally {
      setBusy(false)
    }
  }

  async function runRebuild() {
    setStep('running')
    setError(null)
    try {
      const result = await rebuildLibrary()
      setSummary(result)
      setStep('done')
      onFinished()
    } catch (rebuildError) {
      setError(errorMessage(rebuildError))
      setStep('preview')
    }
  }

  return (
    <Modal
      open={open}
      onClose={step === 'running' ? () => {} : onClose}
      label="Rebuild library"
      className="max-w-2xl"
    >
      <div className="max-h-[82vh] overflow-y-auto px-5 pt-5 pb-4 pe-12">
        <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-fg">
          {step === 'done' ? 'Library rebuilt' : 'Rebuild library'}
        </h2>

        {step === 'confirm' ? (
          <>
            <p className="mt-2 text-[12.5px] leading-6 text-fg-muted">
              A rebuild scans every registered root and replaces the library index. Your notes,
              ratings, statuses and posters are restored afterwards. The database is backed up
              automatically before anything is written.
            </p>
            <p className="mt-2 text-[11.5px] text-fg-subtle">
              Start with a dry run to see what would be imported. Nothing is written during a dry
              run.
            </p>
          </>
        ) : null}

        {step === 'preview' && preview ? (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: 'Titles', value: preview.totalGroups },
                { label: 'Files', value: preview.totalFiles },
                { label: 'Episodes', value: preview.episodeCount },
                { label: 'Size', value: formatBytes(preview.totalSizeBytes) },
              ].map((stat) => (
                <div key={stat.label} className="rounded border border-line bg-surface-2 px-2.5 py-2">
                  <p className="text-[9px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 text-[13px] font-semibold text-fg tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              {preview.roots.map((root) => (
                <div
                  key={root.id}
                  className="flex items-center gap-2 rounded border border-line/60 bg-surface-2 px-2.5 py-1.5 text-[11px]"
                >
                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-fg-muted">
                    {root.path}
                  </span>
                  <span className={cn('shrink-0 text-[10px]', root.exists ? 'text-fg-subtle' : 'text-danger')}>
                    {root.exists ? `${root.groupCount} titles · ${root.fileCount} files` : 'offline'}
                  </span>
                </div>
              ))}
            </div>

            {preview.warnings.length > 0 ? (
              <div className="rounded border border-danger/25 bg-danger/5 px-3 py-2 text-[11px] text-danger">
                {preview.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
                <p className="mt-1 text-fg-subtle">
                  Reconnect the drive or remove the root before rebuilding — otherwise its titles
                  would be dropped from the index.
                </p>
              </div>
            ) : null}

            <p className="text-[11px] text-fg-subtle">
              The database will be copied to a backup file before the index is replaced.
            </p>
          </div>
        ) : null}

        {step === 'running' ? (
          <div className="flex items-center gap-2.5 py-10 text-[12.5px] text-fg-muted">
            <LoaderCircle className="size-4 animate-spin" />
            Scanning roots, backing up, then importing. This can take a minute.
          </div>
        ) : null}

        {step === 'done' && summary ? (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2 rounded border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-[12px] text-fg">
              <CircleCheckBig className="size-4 text-emerald-400" />
              Imported {summary.items} titles from {summary.copies} files.
            </div>
            <p className="text-[11.5px] text-fg-muted">
              Removed {summary.removedItems} old titles ({summary.removedCopies} files) ·{' '}
              {(summary.durationMs / 1000).toFixed(1)}s
            </p>
            {summary.backupPath ? (
              <p className="break-all rounded border border-line bg-surface-2 px-2.5 py-1.5 font-mono text-[10px] text-fg-subtle">
                Backup: {summary.backupPath}
              </p>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="mt-3 flex items-start gap-2 rounded border border-danger/30 bg-danger/5 px-3 py-2 text-[11.5px] text-danger">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span className="break-all">{error}</span>
          </div>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          {step === 'confirm' ? (
            <>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={() => void runPreview()} disabled={busy}>
                {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
                Dry run
              </Button>
            </>
          ) : null}
          {step === 'preview' ? (
            <>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void runRebuild()}
                disabled={(preview?.warnings.length ?? 0) > 0}
              >
                <RefreshCw className="size-3.5" />
                Rebuild now
              </Button>
            </>
          ) : null}
          {step === 'done' ? (
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
