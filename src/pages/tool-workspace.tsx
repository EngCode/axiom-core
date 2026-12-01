/**======> Reference By Comment <======
 * ===> 01 - Tool Workspace Page
 */

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowLeft, Download, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button, Card, CardHeader, PageHeader } from '@/components/ui'
import {
  listPresets,
  removePreset,
  savePreset,
  type ToolPreset,
  type ToolPresetValues,
} from '@/lib/tools/tool-presets'
import { categoryLabel, toolById, toolRequiresImage, type ToolId } from '@/lib/tools/tools'
import { cn } from '@/lib/utils'
import { ContrastTool } from '@/components/tools/contrast-tool'
import { PresetPanel } from '@/components/tools/preset-panel'
import { ToolControls } from '@/components/tools/tool-controls'
import {
  formatMime, loadBatchEntry, processImage, stripExtension, triggerDownload,
  type BatchEntry, type BatchResult, type OutputFormat, type ProcessSettings,
} from '@/lib/tools/image-processing'

//=====> Tool Workspace Page <=====//

export default function ToolWorkspacePage() {
  //===> Tool State <===//
  const { toolId } = useParams()
  const tool = toolById(toolId)
  const mode: ToolId = tool?.id ?? 'resize'
  const needsImage = toolRequiresImage(mode)
  const presetsEnabled = mode === 'resize' || mode === 'convert' || mode === 'tint'

  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [source, setSource] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [fileName, setFileName] = useState('image')
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [lockAspect, setLockAspect] = useState(true)
  const [format, setFormat] = useState<OutputFormat>('png')
  const [quality, setQuality] = useState(0.9)
  const [tint, setTint] = useState('#f5253f')
  const [intensity, setIntensity] = useState(45)
  const [result, setResult] = useState<string | null>(null)
  const [palette, setPalette] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [presets, setPresets] = useState<ToolPreset[]>(() => listPresets(mode))

  //===> Batch State <===//
  const [batch, setBatch] = useState<BatchEntry[]>([])
  const [batchResults, setBatchResults] = useState<Record<string, BatchResult>>({})
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [batchBusy, setBatchBusy] = useState(false)
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null)
  const batchRef = useRef<BatchEntry[]>([])

  //===> Remember The Last Opened Tools <===//
  useEffect(() => {
    if (!tool) return
    try {
      const current = JSON.parse(
        window.localStorage.getItem('axiom.tools.recent') ?? '[]',
      ) as string[]
      const next = [tool.id, ...current.filter((id) => id !== tool.id)].slice(0, 6)
      window.localStorage.setItem('axiom.tools.recent', JSON.stringify(next))
    } catch {
      /* storage may be unavailable */
    }
  }, [tool])

  //===> Reload Presets For This Tool <===//
  useEffect(() => {
    setPresets(listPresets(mode))
  }, [mode])

  //===> Keep Batch Ref In Sync & Revoke On Unmount <===//
  useEffect(() => {
    batchRef.current = batch
  }, [batch])

  useEffect(
    () => () => {
      batchRef.current.forEach((entry) => URL.revokeObjectURL(entry.source))
    },
    [],
  )

  //===> Activate A Batch Entry <===//
  function activate(entry: BatchEntry, existing?: BatchResult) {
    setActiveId(entry.id)
    setImage(entry.image)
    setSource(entry.source)
    setWidth(entry.width)
    setHeight(entry.height)
    setFileName(stripExtension(entry.name))
    setResult(existing?.dataUrl ?? null)
    setPalette(existing?.palette ?? [])
    setError(null)
  }

  //===> Load Files Into The Batch <===//
  async function loadFiles(fileList: FileList | null, append: boolean) {
    if (!fileList?.length) return
    const files = [...fileList]
    const outcomes = await Promise.allSettled(files.map(async (file) => {
      if (!file.type.startsWith('image/')) throw new Error('Unsupported image type')
      return loadBatchEntry(file)
    }))
    const entries: BatchEntry[] = []
    const errors: string[] = []
    outcomes.forEach((outcome, index) => {
      if (outcome.status === 'fulfilled') entries.push(outcome.value)
      else errors.push(`${files[index].name}: ${String(outcome.reason)}`)
    })

    if (entries.length > 0) {
      if (append) {
        const merged = [...batchRef.current, ...entries]
        batchRef.current = merged
        setBatch(merged)
        setSelected((current) => new Set([...current, ...entries.map((entry) => entry.id)]))
        if (!activeId) activate(entries[0])
      } else {
        batchRef.current.forEach((entry) => URL.revokeObjectURL(entry.source))
        batchRef.current = entries
        setBatch(entries)
        setBatchResults({})
        setSelected(new Set(entries.map((entry) => entry.id)))
        activate(entries[0])
      }
    }

    setError(errors.length > 0 ? errors.join('\n') : null)
  }

  //===> Remove A Batch Entry <===//
  function removeEntry(id: string) {
    const entry = batch.find((candidate) => candidate.id === id)
    if (entry) URL.revokeObjectURL(entry.source)

    const next = batch.filter((candidate) => candidate.id !== id)
    batchRef.current = next
    setBatch(next)
    setBatchResults((current) => {
      const rest = { ...current }
      delete rest[id]
      return rest
    })
    setSelected((current) => {
      const rest = new Set(current)
      rest.delete(id)
      return rest
    })

    if (activeId === id) {
      if (next[0]) {
        activate(next[0], batchResults[next[0].id])
      } else {
        setActiveId(null)
        setImage(null)
        setSource(null)
        setWidth(0)
        setHeight(0)
        setFileName('image')
        setResult(null)
        setPalette([])
      }
    }
  }

  //===> Switch Active Entry From The Queue <===//
  function selectEntry(entry: BatchEntry) {
    activate(entry, batchResults[entry.id])
  }

  //===> Apply The Current Tool To One Image <===//
  function applyTool() {
    if (!image) return
    setError(null)
    try {
      const next = processImage(
        image,
        mode,
        { width, height, format, quality, tint, intensity },
        { width, height },
      )
      setResult(next.dataUrl ?? null)
      setPalette(next.palette ?? [])
      if (activeId) {
        setBatchResults((current) => ({ ...current, [activeId]: next }))
      }
    } catch (toolError) {
      setError(toolError instanceof Error ? toolError.message : String(toolError))
    }
  }

  //===> Apply The Current Tool To Every Selected Image <===//
  async function applyBatch() {
    if (!image) return
    const targets = batch.filter((entry) => selected.has(entry.id))
    if (targets.length === 0) {
      setError('Select at least one image in the batch.')
      return
    }

    setError(null)
    setBatchBusy(true)
    setBatchProgress({ done: 0, total: targets.length })

    // Scale every image by the same factor as the active image.
    const scaleX = image.width > 0 ? width / image.width : 1
    const scaleY = image.height > 0 ? height / image.height : 1
    const settings: ProcessSettings = { width, height, format, quality, tint, intensity }
    const produced: Record<string, BatchResult> = {}

    try {
      for (const [index, entry] of targets.entries()) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        try {
          produced[entry.id] = processImage(entry.image, mode, settings, {
            width: entry.image.width * scaleX,
            height: entry.image.height * scaleY,
          })
        } catch (error) {
          produced[entry.id] = { error: error instanceof Error ? error.message : String(error) }
        }
        setBatchProgress({ done: index + 1, total: targets.length })
      }

      setBatchResults((current) => ({ ...current, ...produced }))
      if (activeId && produced[activeId]) {
        setResult(produced[activeId].dataUrl ?? null)
        setPalette(produced[activeId].palette ?? [])
      }
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : String(batchError))
    } finally {
      setBatchBusy(false)
      setBatchProgress(null)
    }
  }

  //===> Download Every Processed Image <===//
  function downloadAll() {
    const extension = formatMime(mode === 'convert' ? format : 'png').ext
    for (const entry of batch) {
      const dataUrl = batchResults[entry.id]?.dataUrl
      if (!dataUrl) continue
      triggerDownload(`${stripExtension(entry.name)}-axiom.${extension}`, dataUrl)
    }
  }

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  //===> Preset Actions <===//
  function currentPresetValues(): ToolPresetValues {
    const values: ToolPresetValues = {}
    if (mode === 'resize') {
      values.width = Math.max(1, width)
      values.height = Math.max(1, height)
      values.lockAspect = lockAspect
    }
    if (mode === 'convert') {
      values.format = format
      values.quality = quality
    }
    if (mode === 'tint') {
      values.tint = tint
      values.intensity = intensity
    }
    return values
  }

  function applyPreset(preset: ToolPreset) {
    const values = preset.values
    if (typeof values.width === 'number' && values.width > 0) setWidth(values.width)
    if (typeof values.height === 'number' && values.height > 0) setHeight(values.height)
    if (typeof values.lockAspect === 'boolean') setLockAspect(values.lockAspect)
    if (values.format) setFormat(values.format)
    if (typeof values.quality === 'number') setQuality(values.quality)
    if (typeof values.tint === 'string') setTint(values.tint)
    if (typeof values.intensity === 'number') setIntensity(values.intensity)
  }

  function saveCurrentPreset(name: string) {
    setPresets(savePreset(mode, name, currentPresetValues()))
  }

  function deletePreset(preset: ToolPreset) {
    setPresets(removePreset(mode, preset.id))
  }

  //===> Copy A Hex Swatch <===//
  function copyColor(hex: string) {
    void navigator.clipboard?.writeText(hex)
  }

  const download = formatMime(mode === 'convert' ? format : 'png')

  //===> Render Page <===//
  return (
    <div className="animate-fade-in space-y-4">
      <Link
        to="/tools"
        className="inline-flex items-center gap-1.5 text-[11.5px] text-fg-subtle transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-3.5 rtl:rotate-180" />
        Tools
      </Link>

      <PageHeader
        eyebrow={tool ? categoryLabel(tool.category) : 'Tool'}
        title={tool?.name ?? 'Tool not found'}
        description={tool?.description ?? 'This tool does not exist.'}
      />

      {error ? (
        <Card className="border-danger/30 bg-danger/5 px-4 py-2.5 text-[11.5px] text-danger">
          <span className="whitespace-pre-line">{error}</span>
        </Card>
      ) : null}

      {!needsImage ? (
        <ContrastTool />
      ) : !image ? (
        <Card>
          <div className="grid place-items-center px-6 py-16 text-center">
            <span className="grid size-12 place-items-center rounded-control border border-line bg-surface-2 text-fg-subtle">
              <ImageIcon className="size-5" />
            </span>
            <h2 className="mt-3 text-[14px] font-medium text-fg">Start with an image</h2>
            <p className="mt-1 max-w-sm text-[11.5px] leading-5 text-fg-muted">
              PNG, JPEG or WebP. Choose one or several — processing happens in a canvas in this
              window.
            </p>
            <label className="mt-4 inline-flex h-9 cursor-pointer items-center gap-2 rounded-control bg-accent-strong px-3 text-[12px] font-medium text-accent-fg">
              <Upload className="size-3.5" />
              Choose images
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  void loadFiles(event.target.files, false)
                  event.target.value = ''
                }}
              />
            </label>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Card className="p-3.5">
            <CardHeader
              title={tool?.name ?? 'Tool'}
              hint={`${image.width} × ${image.height}`}
              action={
                <label className="cursor-pointer text-[10.5px] text-accent underline decoration-accent/30 underline-offset-2">
                  Replace
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                      void loadFiles(event.target.files, false)
                      event.target.value = ''
                    }}
                  />
                </label>
              }
            />
            <div className="mt-3">
              <ToolControls
                mode={mode}
                width={width}
                height={height}
                lockAspect={lockAspect}
                format={format}
                quality={quality}
                tint={tint}
                intensity={intensity}
                image={image}
                onWidth={setWidth}
                onHeight={setHeight}
                onLock={setLockAspect}
                onFormat={setFormat}
                onQuality={setQuality}
                onTint={setTint}
                onIntensity={setIntensity}
              />
            </div>

            {presetsEnabled ? (
              <PresetPanel
                mode={mode}
                presets={presets}
                onApply={applyPreset}
                onSave={saveCurrentPreset}
                onRemove={deletePreset}
              />
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" onClick={applyTool}>
                {mode === 'palette' ? 'Extract colours' : 'Apply'}
              </Button>
              {result ? (
                <a
                  href={result}
                  download={`${fileName}-axiom.${download.ext}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line bg-surface-2 px-2.5 text-[11.5px] text-fg transition-colors hover:border-line-strong hover:bg-surface-3"
                >
                  <Download className="size-3.5" />
                  Download
                </a>
              ) : null}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Preview" hint={result ? 'result' : 'source'} />
            <div className="grid min-h-[320px] place-items-center bg-[repeating-conic-gradient(var(--surface-2)_0%_25%,var(--surface)_0%_50%)] bg-[length:18px_18px] p-4">
              <img
                src={result ?? source ?? ''}
                alt={result ? 'Processed preview' : 'Source preview'}
                className="max-h-[520px] max-w-full object-contain"
              />
            </div>
          </Card>
        </div>
      )}

      {needsImage && batch.length > 0 ? (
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
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(event: ChangeEvent<HTMLInputElement>) => {
                    void loadFiles(event.target.files, true)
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
                  <input
                    type="checkbox"
                    checked={included}
                    onChange={() => toggleSelected(entry.id)}
                    aria-label={`Include ${entry.name}`}
                    className="size-3.5 shrink-0 accent-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => selectEntry(entry)}
                    aria-label={`Edit ${entry.name}`}
                    className="size-9 shrink-0 overflow-hidden rounded-control border border-line bg-surface-2"
                  >
                    <img src={entry.source} alt="" className="size-full object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectEntry(entry)}
                    className="min-w-0 flex-1 truncate text-start text-fg-muted transition-colors hover:text-fg"
                    title={entry.name}
                  >
                    {entry.name}
                  </button>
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
                        download={`${stripExtension(entry.name)}-axiom.${download.ext}`}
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
                  <button
                    type="button"
                    aria-label={`Remove ${entry.name}`}
                    title="Remove from batch"
                    onClick={() => removeEntry(entry.id)}
                    className="grid size-6 shrink-0 place-items-center rounded text-fg-subtle transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void applyBatch()}
              disabled={batchBusy}
            >
              {batchBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {mode === 'palette' ? 'Extract from selected' : 'Apply to selected'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={downloadAll}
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
      ) : null}

      {needsImage && palette.length > 0 ? (
        <Card>
          <CardHeader title="Palette" hint="click to copy" />
          <div className="grid grid-cols-5 gap-2 px-3 pb-3 sm:grid-cols-10">
            {palette.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => copyColor(hex)}
                className="group overflow-hidden rounded-control border border-line text-center"
                title={`Copy ${hex}`}
              >
                <span className="block h-10" style={{ backgroundColor: hex }} />
                <span className="block px-1 py-1 font-mono text-[9px] text-fg-subtle group-hover:text-fg">
                  {hex}
                </span>
              </button>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  )
}
