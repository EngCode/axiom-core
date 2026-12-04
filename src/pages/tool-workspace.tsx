/**======> Reference By Comment <======
 * ===> 01 - Tool Workspace Page
 */

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowLeft, Download, Image as ImageIcon, Upload } from 'lucide-react'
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
import { ToolBatchPanel } from '@/components/tools/tool-batch-panel'
import { ContrastTool } from '@/components/tools/contrast-tool'
import { PresetPanel } from '@/components/tools/preset-panel'
import { ToolControls } from '@/components/tools/tool-controls'
import {
  loadBatchEntry, processImage, stripExtension, triggerDownload,
  type BatchEntry, type BatchResult, type OutputFormat, type ProcessSettings,
} from '@/lib/tools/image-processing'
import { ActionButton, TextControl } from '@/components/sdk-controls'

//=====> Tool Workspace Page <=====//

export default function ToolWorkspacePage() {
  const { toolId } = useParams()
  return <ToolWorkspace key={toolId} toolId={toolId} />
}

function ToolWorkspace({ toolId }: { toolId?: string }) {
  //===> Tool State <===//
  const tool = toolById(toolId)
  const mode: ToolId = tool?.id ?? 'resize'
  const needsImage = toolRequiresImage(mode)
  const presetsEnabled = mode === 'resize' || mode === 'convert' || mode === 'tint'

  const [activeId, setActiveId] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [lockAspect, setLockAspect] = useState(true)
  const [format, setFormat] = useState<OutputFormat>('png')
  const [quality, setQuality] = useState(0.9)
  const [tint, setTint] = useState('#f5253f')
  const [intensity, setIntensity] = useState(45)
  const [error, setError] = useState<string | null>(null)
  const [presets, setPresets] = useState<ToolPreset[]>(() => listPresets(mode))

  //===> Batch State <===//
  const [batch, setBatch] = useState<BatchEntry[]>([])
  const [batchResults, setBatchResults] = useState<Record<string, BatchResult>>({})
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [batchBusy, setBatchBusy] = useState(false)
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null)
  const batchRef = useRef<BatchEntry[]>([])
  const busyRef = useRef(false)
  const alive = useRef(true)
  const busy = batchBusy || loadingFiles
  const active = batch.find(({ id }) => id === activeId)
  const image = active?.image
  const fileName = stripExtension(active?.name ?? 'image')
  const activeResult = activeId ? batchResults[activeId] : undefined
  const result = activeResult?.dataUrl
  const palette = activeResult?.palette ?? []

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

  //===> Release Loaded Files When Leaving A Tool <===//
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      batchRef.current.forEach((entry) => URL.revokeObjectURL(entry.source))
    }
  }, [])

  //===> Activate A Batch Entry <===//
  function activate(entry: BatchEntry) {
    setActiveId(entry.id)
    setWidth(entry.width)
    setHeight(entry.height)
    setError(null)
  }

  //===> Load Files Into The Batch <===//
  async function loadFiles(fileList: FileList | null, append: boolean) {
    if (!fileList?.length || busyRef.current) return
    busyRef.current = true
    setLoadingFiles(true)
    const files = [...fileList]
    const outcomes = await Promise.allSettled(files.map(async (file) => {
      if (file.type && !file.type.startsWith('image/')) throw new Error('Unsupported image type')
      return loadBatchEntry(file)
    }))
    const entries: BatchEntry[] = []
    const errors: string[] = []
    outcomes.forEach((outcome, index) => {
      if (outcome.status === 'fulfilled') entries.push(outcome.value)
      else errors.push(`${files[index].name}: ${String(outcome.reason)}`)
    })

    if (!alive.current) {
      entries.forEach(({ source }) => URL.revokeObjectURL(source))
      return
    }
    busyRef.current = false
    setLoadingFiles(false)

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
    if (busyRef.current) return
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
        activate(next[0])
      } else {
        setActiveId(null)
        setWidth(0)
        setHeight(0)
      }
    }
  }

  //===> Switch Active Entry From The Queue <===//
  function selectEntry(entry: BatchEntry) {
    if (!busyRef.current) activate(entry)
  }

  //===> Apply The Current Tool To One Image <===//
  function applyTool() {
    if (!image || !activeId || busyRef.current) return
    setError(null)
    try {
      const next = processImage(
        image,
        mode,
        { width, height, format, quality, tint, intensity },
        { width, height },
      )
      setBatchResults((current) => ({ ...current, [activeId]: next }))
    } catch (toolError) {
      const message = toolError instanceof Error ? toolError.message : String(toolError)
      setBatchResults((current) => ({ ...current, [activeId]: { error: message } }))
    }
  }

  //===> Apply The Current Tool To Every Selected Image <===//
  async function applyBatch() {
    if (!image || busyRef.current) return
    const targets = batch.filter((entry) => selected.has(entry.id))
    if (targets.length === 0) {
      setError('Select at least one image in the batch.')
      return
    }

    setError(null)
    busyRef.current = true
    setBatchBusy(true)
    setBatchProgress({ done: 0, total: targets.length })

    // Scale every image by the same factor as the active image.
    const scaleX = image.width > 0 ? width / image.width : 1
    const scaleY = image.height > 0 ? height / image.height : 1
    const settings: ProcessSettings = { width, height, format, quality, tint, intensity }
    const produced: Record<string, BatchResult> = {}

    try {
      for (const [index, entry] of targets.entries()) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
        if (!alive.current) return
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
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : String(batchError))
    } finally {
      busyRef.current = false
      if (alive.current) {
        setBatchBusy(false)
        setBatchProgress(null)
      }
    }
  }

  //===> Download Every Processed Image <===//
  function downloadAll() {
    const names = new Set<string>()
    for (const entry of batch) {
      const output = batchResults[entry.id]
      if (!output?.dataUrl || !output.extension) continue
      const base = `${stripExtension(entry.name)}-axiom`
      let name = `${base}.${output.extension}`
      for (let index = 2; names.has(name.toLowerCase()); index++) name = `${base}-${index}.${output.extension}`
      names.add(name.toLowerCase())
      triggerDownload(name, output.dataUrl)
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

  //===> Render Page <===//
  return (
    <div className="material-stack animate-fade-in">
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

      {error || activeResult?.error ? (
        <Card className="border-danger/30 bg-danger/5 px-4 py-2.5 text-[11.5px] text-danger">
          <span role="alert" className="whitespace-pre-line">{error ?? activeResult?.error}</span>
        </Card>
      ) : null}

      {!tool ? null : !needsImage ? (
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
              <TextControl
                type="file"
                accept="image/*"
                disabled={busy}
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
        <div className="material-grid grid lg:grid-cols-[300px_minmax(0,1fr)]">
          <Card className="p-3.5">
            <CardHeader
              title={tool?.name ?? 'Tool'}
              hint={`${image.width} × ${image.height}`}
              action={
                <label className="cursor-pointer text-[10.5px] text-accent underline decoration-accent/30 underline-offset-2">
                  Replace
                  <TextControl
                    type="file"
                    accept="image/*"
                  disabled={busy}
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
              <Button variant="primary" size="sm" onClick={applyTool} disabled={busy}>
                {mode === 'palette' ? 'Extract colours' : 'Apply'}
              </Button>
              {result ? (
                <a
                  href={result}
                  download={`${fileName}-axiom.${activeResult?.extension}`}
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
                src={result ?? active?.source}
                alt={result ? 'Processed preview' : 'Source preview'}
                className="max-h-[520px] max-w-full object-contain"
              />
            </div>
          </Card>
        </div>
      )}

      {needsImage && batch.length > 0 ? (
        <ToolBatchPanel batch={batch} batchResults={batchResults} selected={selected} activeId={activeId}
          batchProgress={batchProgress} busy={busy} batchBusy={batchBusy} paletteMode={mode === 'palette'}
          onAdd={(files) => void loadFiles(files, true)} onUse={selectEntry} onRemove={removeEntry}
          onToggle={toggleSelected} onApply={() => void applyBatch()} onDownloadAll={downloadAll} />
      ) : null}

      {needsImage && palette.length > 0 ? (
        <Card>
          <CardHeader title="Palette" hint="click to copy" />
          <div className="grid grid-cols-5 gap-2 px-3 pb-3 sm:grid-cols-10">
            {palette.map((hex) => (
              <ActionButton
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
              </ActionButton>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  )
}
