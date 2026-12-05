/**======> Reference By Comment <======
 * ===> 01 - Startup Cache
 * ===> 02 - External Snapshots
 */

import { normalizeAppearance, previewBackgroundFromUrl } from '@/lib/appearance'
import { APP_VERSION, LEGACY_STORAGE_KEY, STORAGE_KEY, createSeedState } from './data'
import { normalizeIdentity } from '@/lib/identity'
import { normalizeTheme, previewThemeFromUrl } from '@/lib/themes/registry'
import type { AppState } from '@/lib/types'

//=====> Startup Cache <=====//

function withPreviewOverrides(state: AppState): AppState {
  const theme = previewThemeFromUrl()
  const background = previewBackgroundFromUrl()

  //===> Guard Clause: Nothing To Preview <===//
  if (!theme && !background) return state

  //===> Apply Preview Overrides <===//
  return {
    ...state,
    theme: theme ?? state.theme,
    appearance: background
      ? normalizeAppearance({ background: { ...state.appearance.background, ...background } })
      : state.appearance,
  }
}

export function loadPersonalState(fresh = false): AppState {
  const seed = createSeedState()
  if (fresh || typeof window === 'undefined') return withPreviewOverrides(seed)

  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return withPreviewOverrides(seed)

    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!parsed || parsed.version !== APP_VERSION) return withPreviewOverrides(seed)

    return withPreviewOverrides({
      ...seed,
      ...parsed,
      theme: normalizeTheme(parsed.theme),
      identity: normalizeIdentity(parsed.identity),
      appearance: normalizeAppearance(parsed.appearance),
      projects: Array.isArray(parsed.projects) ? parsed.projects : seed.projects,
      issues: Array.isArray(parsed.issues) ? parsed.issues : seed.issues,
      notes: Array.isArray(parsed.notes) ? parsed.notes : seed.notes,
      activity: Array.isArray(parsed.activity) ? parsed.activity : seed.activity,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      timeEntries: Array.isArray(parsed.timeEntries) ? parsed.timeEntries : seed.timeEntries,
      counters: parsed.counters ?? seed.counters,
    })
  } catch {
    return withPreviewOverrides(seed)
  }
}

//=====> External Snapshots <=====//

/** Normalizes a snapshot that came from outside this tab, or rejects it when the
 * database was written by a build with a different state shape. */
export function adoptSnapshot(persisted: AppState | null): AppState | null {
  if (!persisted) return null
  if (persisted.version !== APP_VERSION) {
    console.warn(
      `Axiom Core: ignoring a saved workspace at version ${persisted.version}; this build reads version ${APP_VERSION}.`,
    )
    return null
  }
  return {
    ...persisted,
    history: Array.isArray(persisted.history) ? persisted.history : [],
    timeEntries: Array.isArray(persisted.timeEntries) ? persisted.timeEntries : [],
    theme: normalizeTheme(persisted.theme),
    identity: normalizeIdentity(persisted.identity),
    appearance: normalizeAppearance(persisted.appearance),
  }
}
