/**======> Reference By Comment <======
 * ===> 01 - Theme Registry
 * ===> 02 - Resolution & Cycling
 */

//=====> Theme Registry <=====//

export interface ThemeDefinition {
  id: ThemeId
  name: string
  description: string
  mode: 'dark' | 'light'
  /** [canvas, accent, foreground] used for previews in the picker. */
  swatch: [string, string, string]
}

export type ThemeId = 'classic' | 'graphite' | 'paper' | 'mist'

export const THEMES: ThemeDefinition[] = [
  { id: 'graphite', name: 'Graphite', description: 'Crimson on soft charcoal.', mode: 'dark', swatch: ['#121119', '#ff4e65', '#f2f1f7'] },
  {
    id: 'classic',
    name: 'Classic',
    description: 'Crimson over ink and slate.',
    mode: 'dark',
    swatch: ['#0a0b10', '#ff3b52', '#edeef3'],
  },
  { id: 'paper', name: 'Paper', description: 'Warm ivory and terracotta.', mode: 'light', swatch: ['#f1ece4', '#92552d', '#28221c'] },
  { id: 'mist', name: 'Mist', description: 'Cool blue on a pale slate canvas.', mode: 'light', swatch: ['#eaf0f6', '#345f99', '#202b3b'] },
]

export const DEFAULT_THEME: ThemeId = 'graphite'

//=====> Resolution & Cycling <=====//

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((theme) => theme.id === value)
}

/** Retired and unrecognized theme IDs fall back to the default. */
export function normalizeTheme(value: unknown): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME
}

/** Previews a registered theme without changing the saved choice. */
export function previewThemeFromUrl(): ThemeId | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('theme')
  return isThemeId(value) ? value : null
}

export function themeMeta(id: ThemeId): ThemeDefinition {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}

export function nextTheme(id: ThemeId): ThemeDefinition {
  const index = THEMES.findIndex((theme) => theme.id === id)
  return THEMES[(index + 1) % THEMES.length]
}
