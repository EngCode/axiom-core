/**======> Reference By Comment <======
 * ===> 01 - Personal Workspace Persistence
 */

import { useEffect, useRef, type Dispatch } from 'react'
import { listen } from '@tauri-apps/api/event'
import { STORAGE_KEY } from './data'
import { loadStateFromDisk, saveStateToDisk } from './db'
import type { PersonalAction } from './personal-reducer'
import { adoptSnapshot } from './personal-snapshot'
import { isTauri } from '@/lib/tauri'
import type { AppState } from '@/lib/types'

//=====> Personal Workspace Persistence <=====//

export function usePersonalPersistence(state: AppState, dispatch: Dispatch<PersonalAction>) {
  // A snapshot that came from SQLite is already durable. Writing it straight back
  // could overwrite a newer API write that landed while the snapshot was loading.
  const skipNextDiskWrite = useRef(false)

  useEffect(() => {
    try {
      // localStorage stays warm as an instant-start cache and as the cross-window
      // channel; SQLite is the durable store when running inside Tauri.
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* storage may be unavailable (private mode); the app still works in memory */
    }

    if (!isTauri()) return
    if (skipNextDiskWrite.current) {
      skipNextDiskWrite.current = false
      return
    }
    const timer = window.setTimeout(() => {
      void saveStateToDisk(state)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [state])

  // Hydrate from SQLite on startup. If the database is empty, the seed state is
  // written back by the effect above.
  useEffect(() => {
    let cancelled = false
    void loadStateFromDisk().then((persisted) => {
      if (cancelled) return
      const next = adoptSnapshot(persisted)
      if (!next) return
      skipNextDiskWrite.current = true
      dispatch({ type: 'state/replace', state: next })
    })
    return () => {
      cancelled = true
    }
  }, [dispatch])

  // The local HTTP API writes through the same database. When an external AI mutates a task,
  // adopt the persisted snapshot so the open window and the database do not diverge.
  useEffect(() => {
    if (!isTauri()) return
    let stopped = false
    let unlisten: (() => void) | undefined

    void listen('axiom://state-changed', () => {
      void loadStateFromDisk().then((persisted) => {
        if (stopped) return
        const next = adoptSnapshot(persisted)
        if (!next) return
        skipNextDiskWrite.current = true
        dispatch({ type: 'state/replace', state: next })
      })
    }).then((dispose) => {
      if (stopped) dispose()
      else unlisten = dispose
    })

    return () => {
      stopped = true
      unlisten?.()
    }
  }, [dispatch])
  // Other windows (e.g. quick capture) share this origin's localStorage. When one
  // of them writes, adopt its state so the main window stays live.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY || !event.newValue) return
      try {
        const next = adoptSnapshot(JSON.parse(event.newValue) as AppState)
        if (next) dispatch({ type: 'state/replace', state: next })
      } catch {
        /* ignore malformed external writes */
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [dispatch])
}
