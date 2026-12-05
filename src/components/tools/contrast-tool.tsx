/**======> Reference By Comment <======
 * ===> 01 - Contrast Tool
 */

import { useEffect, useState } from 'react'
import { ArrowLeftRight, Copy } from 'lucide-react'
import { Button, Card, CardHeader, Input } from '@/components/ui'
import { contrastRatio, contrastRating, normalizeHex, readableOn } from '@/lib/tools/contrast'
import { PresetPanel } from './preset-panel'
import { listPresets, removePreset, savePreset } from '@/lib/tools/tool-presets'
import { cn } from '@/lib/utils'
import { TextControl } from '@/components/sdk-controls'

//=====> Contrast Tool <=====//

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const [draft, setDraft] = useState(value)

  useEffect(() => setDraft(value), [value])

  return (
    <label className="block text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
      {label}
      <div className="mt-1 flex items-center gap-2">
        <TextControl
          type="color"
          value={value}
          aria-label={`${label} colour picker`}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 w-12 cursor-pointer rounded-control border border-line bg-surface-2"
        />
        <Input
          value={draft}
          spellCheck={false}
          aria-label={`${label} hex`}
          onChange={(event) => {
            setDraft(event.target.value)
            const input = event.target.value
            if (/^#?[0-9a-f]{6}$/i.test(input.trim())) {
              const next = normalizeHex(input)
              if (next) onChange(next)
            }
          }}
          onBlur={() => {
            const next = normalizeHex(draft)
            if (next) onChange(next)
            setDraft(next ?? value)
          }}
          onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
          controlSize="sm" className="font-mono"
        />
      </div>
    </label>
  )
}

export function ContrastTool() {
  //===> Colour State <===//
  const [foreground, setForeground] = useState('#111827')
  const [background, setBackground] = useState('#f9fafb')
  const [copied, setCopied] = useState(false)
  const [presets, setPresets] = useState(() => listPresets('contrast'))

  //===> Derive Ratio & Ratings <===//
  const ratio = contrastRatio(foreground, background)
  const rating = contrastRating(ratio)
  const badges = [
    { id: 'aa', label: 'AA · normal', pass: rating.aa, hint: '4.5:1' },
    { id: 'aaa', label: 'AAA · normal', pass: rating.aaa, hint: '7:1' },
    { id: 'large', label: 'AA · large', pass: rating.aaLarge, hint: '3:1' },
  ]
  const suggestion = readableOn(background)

  function update(setter: (value: string) => void, value: string) {
    setter(value)
    setCopied(false)
  }

  async function copyCss() {
    try {
      if (!navigator.clipboard) return
      await navigator.clipboard.writeText(
        `color: ${foreground}; background-color: ${background};`,
      )
    } catch {
      return
    }
    setCopied(true)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Card className="p-3.5">
        <CardHeader title="Colours" hint="WCAG 2.2" />
        <div className="mt-3 space-y-3">
          <ColorField
            label="Text"
            value={foreground}
            onChange={(value) => update(setForeground, value)}
          />
          <ColorField
            label="Background"
            value={background}
            onChange={(value) => update(setBackground, value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const next = foreground
                update(setForeground, background)
                update(setBackground, next)
              }}
            >
              <ArrowLeftRight className="size-3.5" />
              Swap
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void copyCss()}>
              <Copy className="size-3.5" />
              {copied ? 'Copied' : 'Copy CSS'}
            </Button>
          </div>
          <p className="text-[10.5px] leading-5 text-fg-subtle">
            Normal text needs 4.5:1 for AA and 7:1 for AAA. Large text needs 3:1 for AA.
          </p>
          <PresetPanel mode="contrast" presets={presets}
            onSave={(name) => setPresets(savePreset('contrast', name, { foreground, background }))}
            onRemove={({ id }) => setPresets(removePreset('contrast', id))}
            onApply={({ values }) => {
              const text = values.foreground && normalizeHex(values.foreground)
              const fill = values.background && normalizeHex(values.background)
              if (text) update(setForeground, text)
              if (fill) update(setBackground, fill)
            }} />
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="overflow-hidden">
          <CardHeader title="Preview" hint={`${foreground} on ${background}`} />
          <div
            className="m-3 rounded-control border border-line/40 p-5"
            style={{ backgroundColor: background, color: foreground }}
          >
            <p className="text-[34px] leading-none font-semibold">Aa</p>
            <p className="mt-3 text-[13px] leading-6">
              The quick brown fox jumps over the lazy dog.
            </p>
            <p className="mt-1 text-[11px] leading-5">
              Small print matters too — labels, captions and helper text all need to stay legible.
            </p>
            <span
              className="mt-4 inline-flex h-9 items-center rounded-control border px-3 text-xs font-medium"
              style={{ borderColor: foreground }}
            >
              Button label
            </span>
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-baseline gap-2">
            <p className="text-[28px] leading-none font-semibold text-fg tabular-nums">
              {(Math.floor(ratio * 100) / 100).toFixed(2)}
              <span className="text-[13px] font-normal text-fg-subtle">:1</span>
            </p>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10.5px] font-medium',
                rating.aaLarge
                  ? 'bg-ok-soft text-ok'
                  : 'bg-danger-soft text-danger',
              )}
            >
              {rating.label}
            </span>
          </div>

          <div className="mt-3 grid gap-1.5 sm:grid-cols-3">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={cn(
                  'rounded-control border px-2.5 py-2',
                  badge.pass
                    ? 'border-ok/25 bg-ok-soft text-ok'
                    : 'border-line bg-surface-2 text-fg-subtle',
                )}
              >
                <p className="text-[11.5px] font-medium">{badge.label}</p>
                <p className="text-[10px] opacity-80">
                  {badge.pass ? 'Pass' : 'Fail'} · {badge.hint}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[10.5px] text-fg-subtle">
            Suggested text colour on this background:
            <span
              className="inline-block size-3 rounded-full border border-line"
              style={{ backgroundColor: suggestion }}
            />
            <span className="font-mono text-fg-muted">{suggestion}</span>
          </p>
        </Card>
      </div>
    </div>
  )
}
