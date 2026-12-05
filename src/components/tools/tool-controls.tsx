/**======> Reference By Comment <======
 * ===> 01 - Image Tool Controls
 */

import { Input, Select } from '@/components/ui'
import { type ToolId } from '@/lib/tools/tools'
import { FORMATS, type OutputFormat } from '@/lib/tools/image-processing'
import { ActionButton, Checkbox, TextControl } from '@/components/sdk-controls'

//=====> Image Tool Controls <=====//

export function ToolControls({
  mode,
  width,
  height,
  lockAspect,
  format,
  quality,
  tint,
  intensity,
  image,
  onWidth,
  onHeight,
  onLock,
  onFormat,
  onQuality,
  onTint,
  onIntensity,
}: {
  mode: ToolId
  width: number
  height: number
  lockAspect: boolean
  format: OutputFormat
  quality: number
  tint: string
  intensity: number
  image: HTMLImageElement
  onWidth: (value: number) => void
  onHeight: (value: number) => void
  onLock: (value: boolean) => void
  onFormat: (value: OutputFormat) => void
  onQuality: (value: number) => void
  onTint: (value: string) => void
  onIntensity: (value: number) => void
}) {
  //===> Resize Controls <===//
  if (mode === 'resize') {
    const ratio = image.width / image.height
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
            Width
            <Input
              type="number"
              min={1}
              value={width}
              onChange={(event) => {
                const next = Number(event.target.value)
                onWidth(next)
                if (lockAspect) onHeight(Math.max(1, Math.round(next / ratio)))
              }}
              className="mt-1"
            />
          </label>
          <label className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
            Height
            <Input
              type="number"
              min={1}
              value={height}
              onChange={(event) => {
                const next = Number(event.target.value)
                onHeight(next)
                if (lockAspect) onWidth(Math.max(1, Math.round(next * ratio)))
              }}
              className="mt-1"
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-fg-muted">
          <Checkbox
            checked={lockAspect}
            onCheckedChange={(isChecked) => onLock(isChecked)}
            className="size-3.5 accent-[var(--accent)]"
          />
          Lock aspect ratio
        </label>
        <div className="flex flex-wrap gap-1.5">
          {[25, 50, 75, 100].map((percent) => (
            <ActionButton
              key={percent}
              type="button"
              onClick={() => {
                onWidth(Math.max(1, Math.round((image.width * percent) / 100)))
                onHeight(Math.max(1, Math.round((image.height * percent) / 100)))
              }}
              className="rounded-control border border-line px-2 py-1 text-[10.5px] text-fg-subtle transition-colors hover:border-line-strong hover:text-fg"
            >
              {percent}%
            </ActionButton>
          ))}
        </div>
      </div>
    )
  }

  //===> Convert Controls <===//
  if (mode === 'convert') {
    return (
      <div className="space-y-3">
        <label className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
          Format
          <Select
            value={format}
            onValueChange={(selectedValue) => onFormat(selectedValue as OutputFormat)}
            controlSize="sm" className="mt-1 w-full rounded-control border border-line bg-surface-2 px-2 text-[12px] text-fg outline-none"
          >
            {FORMATS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </Select>
        </label>
        {format !== 'png' ? (
          <label className="block text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
            Quality
            <span className="float-end text-fg-muted">{Math.round(quality * 100)}%</span>
            <TextControl
              type="range"
              min={0.4}
              max={1}
              step={0.02}
              value={quality}
              onChange={(event) => onQuality(Number(event.target.value))}
              className="mt-2 w-full accent-[var(--accent)]"
            />
          </label>
        ) : null}
      </div>
    )
  }

  //===> Tint Controls <===//
  if (mode === 'tint') {
    return (
      <div className="space-y-3">
        <label className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
          Colour
          <div className="mt-1 flex items-center gap-2">
            <TextControl
              type="color"
              value={tint}
              onChange={(event) => onTint(event.target.value)}
              className="h-9 w-12 cursor-pointer rounded-control border border-line bg-surface-2"
            />
            <Input value={tint} onChange={(event) => onTint(event.target.value)} controlSize="sm" />
          </div>
        </label>
        <label className="block text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
          Strength
          <span className="float-end text-fg-muted">{intensity}%</span>
          <TextControl
            type="range"
            min={0}
            max={100}
            value={intensity}
            onChange={(event) => onIntensity(Number(event.target.value))}
            className="mt-2 w-full accent-[var(--accent)]"
          />
        </label>
      </div>
    )
  }

  //===> Palette Controls <===//
  return (
    <p className="text-[11.5px] leading-5 text-fg-muted">
      Extract the dominant colours from the image. Click a swatch to copy its hex value.
    </p>
  )
}
