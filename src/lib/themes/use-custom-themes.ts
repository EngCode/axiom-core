/**======> Reference By Comment <======
 * ===> 01 - Read Saved Themes
 * ===> 02 - Custom Theme Preferences
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { uid } from '@/lib/utils'
import { themeContrastError, validateTheme, type CustomTheme, type SavedTheme } from './custom-themes'

const STORAGE_KEY = 'axiom.custom-themes.v1'
type ThemePreferences = { themes: SavedTheme[]; activeId: string | null }
const empty: ThemePreferences = { themes: [], activeId: null }

function readThemes(raw: string | null): ThemePreferences {
  try {
    const saved = JSON.parse(raw ?? 'null')
    if (!Array.isArray(saved?.themes)) return empty
    const themes: SavedTheme[] = []
    for (const entry of saved.themes) {
      const theme = validateTheme(entry)
      if (theme && !themeContrastError(theme) && typeof entry.id === 'string' && !themes.some(({ id }) => id === entry.id)) {
        themes.push({ ...theme, id: entry.id })
      }
    }
    return { themes, activeId: themes.some(({ id }) => id === saved.activeId) ? saved.activeId : null }
  } catch {
    return empty
  }
}

function loadThemes() {
  try {
    return readThemes(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return empty
  }
}

//=====> Custom Theme Preferences <=====//

export function useCustomThemes() {
  const [preferences, setPreferences] = useState(loadThemes)

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) setPreferences(readThemes(event.newValue))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const select = useCallback((id: string | null) => {
    const current = loadThemes()
    if (id !== null && !current.themes.some((theme) => theme.id === id)) return false
    if (current.activeId === id) return true
    const next = { ...current, activeId: id }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setPreferences(next)
      return true
    } catch {
      return false
    }
  }, [])

  const save = useCallback((draft: CustomTheme, id?: string) => {
    const theme = validateTheme(draft)
    if (!theme || themeContrastError(theme)) return null
    const current = loadThemes()
    const existing = current.themes.find((entry) => entry.id === id)
    if (current.themes.some((entry) => entry.id !== existing?.id && entry.name.toLowerCase() === theme.name.toLowerCase())) return null
    const saved = { ...theme, id: existing?.id ?? uid() }
    const themes = existing ? current.themes.map((entry) => entry.id === saved.id ? saved : entry) : [...current.themes, saved]
    const next = { themes, activeId: saved.id }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setPreferences(next)
      return saved
    } catch {
      return null
    }
  }, [])

  return useMemo(() => ({
    themes: preferences.themes,
    active: preferences.themes.find(({ id }) => id === preferences.activeId) ?? null,
    select,
    save,
  }), [preferences, select, save])
}
