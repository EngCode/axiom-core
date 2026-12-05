/**======> Reference By Comment <======
 * ===> 01 - Imports & Page Targets
 * ===> 02 - Workspace Preview
 * ===> 03 - Appearance Controls
 */

import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, CircleCheck, FolderKanban, LayoutGrid, Plus, RotateCcw, Upload } from 'lucide-react'

import { BackgroundLayer } from '@/components/app-background'
import { ThemeEditor } from '@/components/appearance/theme-editor'
import { BrandMark } from '@/components/brand-mark'
import { TextControl, ToggleButton } from '@/components/sdk-controls'
import { Button, Field, Input, PageHeader, Select } from '@/components/ui'
import { BACKGROUND_KINDS, BACKGROUND_SCOPES, DEFAULT_APPEARANCE } from '@/lib/appearance'
import { useApp } from '@/lib/store'
import { themePreviewStyle, type CustomTheme } from '@/lib/themes/custom-themes'
import { THEMES, themeMeta } from '@/lib/themes/registry'
import type { BackgroundKind, BackgroundScope, BackgroundSettings } from '@/lib/types'

const PAGE_TARGETS = [
  { path: '/', label: 'Dashboard' },
  { path: '/issues', label: 'Issues' },
  { path: '/calendar', label: 'Calendar' },
  { path: '/projects', label: 'Projects' },
  { path: '/notes', label: 'Notes' },
  { path: '/documents', label: 'Documents' },
  { path: '/library', label: 'Library' },
  { path: '/tools', label: 'Tools' },
  { path: '/appearance', label: 'Appearance' },
  { path: '/user', label: 'User' },
]

async function resizeBackgroundImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)

  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return canvas.toDataURL('image/jpeg', 0.82)
}

//=====> Workspace Preview <=====//

function WorkspacePreview({ name, theme, background, draft }: {
  name: string; theme: string; background: BackgroundSettings; draft: CustomTheme | null
}) {
  return (
    <section aria-label="Live workspace preview" data-theme={draft?.base} style={draft ? themePreviewStyle(draft) : undefined}
      className="appearance-preview min-w-0 overflow-hidden rounded-card border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <h2 className="text-[13px] font-semibold text-fg">Live preview</h2>
        <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] text-fg-muted">{draft?.name ?? theme}</span>
      </div>
      <div className="appearance-preview-cover relative isolate p-4 sm:p-7">
        {background.scope === 'window' && <BackgroundLayer background={background} />}
        <div className="relative grid min-h-[390px] grid-cols-[2.85rem_minmax(0,1fr)] overflow-hidden rounded-[18px] border border-line bg-surface shadow-lg sm:grid-cols-[9rem_minmax(0,1fr)]">
          <div className="sidebar-frame space-y-3 border-e border-line px-2 py-4 sm:px-3">
            <div className="flex min-w-0 items-center gap-2">
              <BrandMark className="size-6 rounded-md" />
              <span className="hidden truncate text-xs font-semibold sm:block">{name}</span>
            </div>
            <div className="space-y-1 text-[11px] text-fg-muted">
              <div className="flex items-center gap-2 rounded-md bg-surface-2 p-1.5 text-fg">
                <LayoutGrid aria-hidden="true" className="size-3.5 shrink-0 text-accent" /><span className="hidden sm:block">Overview</span>
              </div>
              <div className="flex items-center gap-2 p-1.5"><FolderKanban aria-hidden="true" className="size-3.5 shrink-0" /><span className="hidden sm:block">Projects</span></div>
              <div className="flex items-center gap-2 p-1.5"><CalendarDays aria-hidden="true" className="size-3.5 shrink-0" /><span className="hidden sm:block">Calendar</span></div>
            </div>
          </div>
          <div className="relative isolate overflow-hidden bg-canvas p-3 sm:p-5">
            {background.scope === 'content' && <BackgroundLayer background={background} />}
            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-medium text-fg-muted">Projects / Studio</p>
                  <h3 className="mt-2 text-[clamp(1.15rem,3vw,1.8rem)] leading-tight font-semibold tracking-[-0.04em]">Project kickoff</h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-control bg-accent-strong px-2.5 py-1.5 text-[11px] text-accent-fg">
                  <Plus aria-hidden="true" className="size-3" /> New issue
                </span>
              </div>
              <div className="material-panel mt-5 space-y-3 rounded-card border p-4">
                <p className="text-xs font-semibold">Launch checklist</p>
                <p className="text-[11px] leading-relaxed text-fg-muted">Review the brief, confirm the dates, and get the first set of tasks ready.</p>
                <div className="flex items-center gap-1.5 rounded-control bg-surface-2 p-2 text-[11px] text-fg-muted">
                  <CircleCheck aria-hidden="true" className="size-3.5 shrink-0 text-ok" /> Draft the brief
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full w-2/3 rounded-full bg-accent-strong" /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

//=====> Appearance Controls <=====//

export default function AppearancePage() {
  const { state, setTheme, customThemes, updateBackground, updatePageBackground } = useApp()
  const [themeDraft, setThemeDraft] = useState<CustomTheme | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedPage = searchParams.get('page') ?? ''
  const targets = [...PAGE_TARGETS, ...Object.keys(state.appearance.pageBackgrounds)
    .filter((path) => !PAGE_TARGETS.some((entry) => entry.path === path))
    .map((path) => ({ path, label: path }))]
  const page = targets.some(({ path }) => path === requestedPage) ? requestedPage : ''
  const pageBackground = state.appearance.pageBackgrounds[page]
  const background = pageBackground ?? state.appearance.background
  const selected = themeMeta(state.theme)

  function applyBackground(patch: Partial<BackgroundSettings>) {
    if (page) updatePageBackground(page, pageBackground ? patch : { ...state.appearance.background, ...patch })
    else updateBackground(patch)
  }

  function selectTarget(value: string) {
    setSearchParams(value ? { page: value } : {}, { replace: true })
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Appearance" description="Choose a theme, customize its colors, or set a workspace background." />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)]">
        <WorkspacePreview name={state.identity.appName} theme={customThemes.active?.name ?? selected.name} background={background} draft={themeDraft} />
        <aside aria-label="Appearance settings" className="material-panel space-y-5 rounded-card border p-4 sm:p-5">
          <section aria-labelledby="theme-style-label">
            <h2 id="theme-style-label" className="text-[14px] font-semibold">Theme style</h2>
            <div role="group" aria-label="Themes" className="mt-3 grid grid-cols-2 gap-2 min-[480px]:grid-cols-4">
              {THEMES.map((theme) => (
                <ToggleButton key={theme.id} pressed={!customThemes.active && state.theme === theme.id}
                  aria-label={theme.name} title={theme.description} onPressedChange={() => setTheme(theme.id)}
                  className="relative grid min-w-0 gap-1.5 rounded-control p-0.5 text-center aria-pressed:ring-1 aria-pressed:ring-accent/60">
                  <span data-theme={theme.id} className="appearance-swatch relative grid min-h-14 place-items-center rounded-control border text-xl font-semibold">
                    Aa
                    <span data-swatch-dot="" className="absolute end-1.5 bottom-1.5 size-1.5 rounded-full" />
                  </span>
                  <span className="truncate pb-1 text-[11px] font-medium text-fg">{theme.name}</span>
                  {!customThemes.active && state.theme === theme.id && <Check aria-hidden="true" className="absolute -end-1 -top-1 size-4 rounded-full bg-accent-strong p-0.5 text-accent-fg" />}
                </ToggleButton>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-fg-muted">{customThemes.active?.name ?? selected.description}</p>
          </section>

          <section className="space-y-3 border-t border-line pt-4" aria-labelledby="custom-theme-label">
            <h2 id="custom-theme-label" className="text-[14px] font-semibold">Custom theme</h2>
            <ThemeEditor onPreview={setThemeDraft} />
          </section>

          <section className="space-y-3 border-t border-line pt-4" aria-labelledby="background-label">
            <h2 id="background-label" className="text-[14px] font-semibold">Background</h2>
            <Field label="Apply to">
              <Select aria-label="Background page" value={page} onValueChange={selectTarget}>
                <option value="">Every page</option>
                {targets.map(({ path, label }) => <option key={path} value={path}>{label}</option>)}
              </Select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Style">
                <Select aria-label="Background style" value={background.kind} onValueChange={(value) => applyBackground({ kind: value as BackgroundKind })}>
                  {BACKGROUND_KINDS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </Select>
              </Field>
              <Field label="Placement">
                <Select aria-label="Background placement" value={background.scope} onValueChange={(value) => applyBackground({ scope: value as BackgroundScope })}>
                  {BACKGROUND_SCOPES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </Select>
              </Field>
            </div>
            {background.kind === 'image' && (
              <div className="space-y-2">
                <Field label="Image URL">
                  <Input aria-label="Image URL" value={background.imageUrl} placeholder="https://…/texture.jpg"
                    onChange={(event) => applyBackground({ imageUrl: event.target.value })} />
                </Field>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-line bg-surface-2 px-2.5 py-2 text-[12px] focus-within:ring-2 focus-within:ring-accent/50">
                  <Upload aria-hidden="true" className="size-3.5" /> Choose image
                  <TextControl type="file" accept="image/*" className="sr-only" onChange={async (event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (!file?.type.startsWith('image/')) return
                    try {
                      applyBackground({ kind: 'image', imageUrl: await resizeBackgroundImage(file) })
                    } catch {
                      window.alert('That image could not be read.')
                    }
                  }} />
                </label>
              </div>
            )}
            <label className="block text-[11px] font-medium text-fg-muted">
              <span className="flex items-center justify-between">Opacity <span className="tabular-nums">{Math.round(background.opacity * 100)}%</span></span>
              <TextControl type="range" min={0} max={0.4} step={0.02} value={background.opacity}
                onChange={(event) => applyBackground({ opacity: Number(event.target.value) })}
                className="mt-2 w-full cursor-pointer accent-[var(--accent)]" />
            </label>
            <Button size="sm" variant="ghost" onClick={() => {
              if (page) updatePageBackground(page, null)
              else updateBackground(DEFAULT_APPEARANCE.background)
            }}>
              <RotateCcw aria-hidden="true" className="size-3.5" /> {page ? 'Use workspace background' : 'Reset background'}
            </Button>
          </section>
        </aside>
      </div>
    </div>
  )
}
