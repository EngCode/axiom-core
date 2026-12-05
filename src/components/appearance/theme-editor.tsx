/**======> Reference By Comment <======
 * ===> 01 - Palette Draft & File Actions
 * ===> 02 - Theme Editor
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'

import { TextControl } from '@/components/sdk-controls'
import { Button, Field, Input, Select } from '@/components/ui'
import { useApp } from '@/lib/store'
import { presetColors, THEME_COLORS, themeContrastError, themePreviewStyle, validateTheme, type CustomTheme, type ThemeColor } from '@/lib/themes/custom-themes'
import { isThemeId, THEMES, type ThemeId } from '@/lib/themes/registry'
import { normalizeHex } from '@/lib/tools/contrast'

const colorFields = Object.keys(THEME_COLORS) as ThemeColor[]

function newTheme(base: ThemeId): CustomTheme {
  return { base, name: '', colors: presetColors(base) }
}

function exportTheme(theme: CustomTheme) {
  const file = new Blob([JSON.stringify({ version: 1, ...theme }, null, 2) + '\n'], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  const slug = theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  link.download = `${slug || 'custom'}.axiom-theme.json`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

//=====> Theme Editor <=====//

export function ThemeEditor({ onPreview }: { onPreview?: (theme: CustomTheme | null) => void }) {
  const { state, customThemes } = useApp()
  const { active, select, save, themes } = customThemes
  const [draft, setDraft] = useState<CustomTheme>(() => active ?? newTheme(state.theme))
  const [editingId, setEditingId] = useState(active?.id ?? '')
  const [message, setMessage] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setDraft(active ?? newTheme(state.theme))
    setEditingId(active?.id ?? '')
  }, [active, state.theme])

  const sample = useMemo(() => validateTheme({ ...draft, name: draft.name.trim() || 'Custom preview' }), [draft])
  const appliedColors = active?.colors ?? presetColors(state.theme)
  const paletteChanged = !!sample && (sample.base !== (active?.base ?? state.theme) ||
    colorFields.some((key) => sample.colors[key] !== appliedColors[key]))
  const duplicateName = !!sample && themes.some((theme) => theme.id !== editingId && theme.name.toLowerCase() === sample.name.toLowerCase())
  const error = !sample ? 'Enter a hexadecimal color for each field.'
    : themeContrastError(sample) || (duplicateName ? 'Choose a different name or edit the existing saved theme.' : '')
  const ready = error ? null : validateTheme(draft)

  useEffect(() => {
    onPreview?.(paletteChanged ? sample : null)
  }, [onPreview, paletteChanged, sample])

  function selectSavedTheme(id: string) {
    setMessage('')
    if (!id) {
      setEditingId('')
      setDraft(newTheme(active?.base ?? state.theme))
      return
    }
    const saved = themes.find((theme) => theme.id === id)
    if (!saved || !select(id)) {
      setMessage('This theme could not be applied.')
      return
    }
    setDraft(saved)
    setEditingId(saved.id)
  }

  async function importFile(file: File) {
    try {
      if (file.size > 16_384) throw new Error('Invalid theme size')
      const data = JSON.parse(await file.text())
      const theme = data?.version === 1 ? validateTheme(data) : null
      if (!theme) throw new Error('Invalid theme format')
      setEditingId(themes.find((saved) => saved.name.toLowerCase() === theme.name.toLowerCase())?.id ?? '')
      setDraft(theme)
      setMessage('Theme loaded into the editor.')
    } catch {
      setMessage('Choose a valid Axiom theme JSON file.')
    }
  }

  return (
    <div className="space-y-3">
      {themes.length > 0 && (
        <Field label="Saved themes">
          <Select aria-label="Saved themes" value={editingId} onValueChange={selectSavedTheme}>
            <option value="">New custom theme</option>
            {themes.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </Field>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Theme name">
          <Input aria-label="Theme name" maxLength={48} placeholder="My theme" value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Field>
        <Field label="Base theme">
          <Select aria-label="Base theme" value={draft.base} onValueChange={(base) => {
            if (isThemeId(base) && base !== draft.base) setDraft({ ...draft, base, colors: presetColors(base) })
          }}>
            {THEMES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {colorFields.map((key) => (
          <Field key={key} label={THEME_COLORS[key]}>
            <div className="flex gap-1.5">
              <TextControl type="color" aria-label={`Pick ${THEME_COLORS[key].toLowerCase()} color`}
                className="h-9 w-10 shrink-0 cursor-pointer rounded-control border border-line bg-surface-2 p-1"
                value={normalizeHex(draft.colors[key]) ?? presetColors(draft.base)[key]}
                onChange={(event) => setDraft({ ...draft, colors: { ...draft.colors, [key]: event.target.value } })} />
              <Input controlSize="sm" aria-label={`${THEME_COLORS[key]} hex color`} className="min-w-0 px-2"
                spellCheck={false} maxLength={7} value={draft.colors[key]}
                onChange={(event) => setDraft({ ...draft, colors: { ...draft.colors, [key]: event.target.value } })} />
            </div>
          </Field>
        ))}
      </div>
      {sample && !onPreview && (
        <div data-theme={sample.base} style={themePreviewStyle(sample)} aria-label="Palette preview" role="group"
          className="rounded-control border border-line bg-canvas p-2 text-fg">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface p-2">
            <span className="text-xs font-medium">Project kickoff</span>
            <span className="rounded-control bg-accent-strong px-2 py-1.5 text-xs text-accent-fg">New task</span>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-danger" role="status">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" disabled={!ready} onClick={() => {
          if (ready) setMessage(save(ready, editingId) ? 'Theme saved and applied.' : 'This theme could not be saved.')
        }}>{editingId ? 'Update theme' : 'Save theme'}</Button>
        <Button size="sm" disabled={!ready} onClick={() => { if (ready) exportTheme(ready) }}>
          <Download aria-hidden="true" className="size-3.5" /> Export
        </Button>
        <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()}>
          <Upload aria-hidden="true" className="size-3.5" /> Import
        </Button>
        <TextControl ref={fileInput} type="file" aria-label="Import theme file" accept=".json,application/json" className="sr-only" tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void importFile(file)
          }} />
      </div>
      {message && <p className="text-xs text-fg-muted" role="status">{message}</p>}
    </div>
  )
}
