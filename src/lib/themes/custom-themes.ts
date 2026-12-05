/**======> Reference By Comment <======
 * ===> 01 - Theme Format & Validation
 * ===> 02 - Theme Colors
 */

import type { CSSProperties } from 'react'
import { contrastRatio, normalizeHex, relativeLuminance } from '@/lib/tools/contrast'
import { isThemeId, themeMeta, type ThemeId } from './registry'

export const THEME_COLORS = {
  canvas: 'Background',
  surface: 'Panel',
  foreground: 'Text',
  accent: 'Accent',
}

export type ThemeColor = keyof typeof THEME_COLORS
export type ThemePalette = Record<ThemeColor, string>
export type CustomTheme = { name: string; base: ThemeId; colors: ThemePalette }
export type SavedTheme = CustomTheme & { id: string }

export function presetColors(base: ThemeId): ThemePalette {
  const { swatch: [canvas, accent, foreground], surface } = themeMeta(base)
  return { canvas, surface, foreground, accent }
}

export function validateTheme(value: unknown): CustomTheme | null {
  if (!value || typeof value !== 'object') return null
  const { name, base, colors } = value as Partial<CustomTheme>
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 48 || !isThemeId(base)) return null

  const canvas = typeof colors?.canvas === 'string' && normalizeHex(colors.canvas)
  const surface = typeof colors?.surface === 'string' && normalizeHex(colors.surface)
  const foreground = typeof colors?.foreground === 'string' && normalizeHex(colors.foreground)
  const accent = typeof colors?.accent === 'string' && normalizeHex(colors.accent)
  if (!(canvas && surface && foreground && accent)) return null
  return { name: name.trim(), base, colors: { canvas, surface, foreground, accent } }
}

export function themeContrastError({ base, colors: { canvas, surface, foreground, accent } }: CustomTheme): string {
  const surfaces = [canvas, surface]
  const light = themeMeta(base).mode === 'light'
  if (surfaces.some((color) => (relativeLuminance(color) >= 0.18) !== light)) {
    return `Choose ${light ? 'light' : 'dark'} background and panel colors for this base theme.`
  }
  if (surfaces.some((color) => contrastRatio(foreground, color) < 4.5)) {
    return 'Text needs at least 4.5:1 contrast against the background and panel.'
  }
  if (surfaces.some((color) => contrastRatio(accent, color) < 4.5)) {
    return 'The accent needs at least 4.5:1 contrast against the background and panel.'
  }
  return ''
}

//=====> Theme Colors <=====//

export function themeVariables({ colors: { canvas, surface, foreground, accent } }: CustomTheme) {
  const mix = (first: string, percent: number, second: string) =>
    `color-mix(in oklab, ${first} ${percent}%, ${second})`
  return {
    '--canvas': canvas,
    '--surface': surface,
    '--surface-2': mix(foreground, 5, surface),
    '--surface-3': mix(foreground, 9, surface),
    '--line': mix(foreground, 16, surface),
    '--line-strong': mix(foreground, 32, surface),
    '--fg': foreground,
    '--fg-muted': mix(foreground, 88, surface),
    '--fg-subtle': mix(foreground, 76, surface),
    '--accent': accent,
    '--accent-strong': accent,
    '--accent-soft': mix(accent, 14, surface),
    '--accent-fg': contrastRatio('#ffffff', accent) >= contrastRatio('#000000', accent) ? '#ffffff' : '#000000',
  } satisfies Record<string, string>
}

export function themePreviewStyle(theme: CustomTheme): CSSProperties {
  return themeVariables(theme) as CSSProperties
}
