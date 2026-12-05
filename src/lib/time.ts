/**======> Reference By Comment <======
 * ===> 01 - Duration Formatting
 * ===> 02 - Live Clock
 */

import { useEffect, useState } from 'react'
import type { TimeEntry } from './types'

//=====> Duration Formatting <=====//

/** Whole seconds between two ISO timestamps, clamped to a positive value. */
export function secondsBetween(startIso: string, endIso: string | number): number {
  const end = typeof endIso === 'number' ? endIso : new Date(endIso).getTime()
  const start = new Date(startIso).getTime()
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.max(0, Math.floor((end - start) / 1000))
}

/** Elapsed seconds for an entry, counting up to `now` while it is still running. */
export function entrySeconds(entry: TimeEntry, now: number): number {
  const end = entry.endedAt ? new Date(entry.endedAt).getTime() : now
  return secondsBetween(entry.startedAt, end)
}

/** `HH:MM:SS` for the digital clock display. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const seconds = s % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

/** Compact `1h 23m` (or `45s`) for totals and list rows. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  if (s < 60) return `${s}s`
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  if (hours === 0) return `${minutes}m`
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

//=====> Live Clock <=====//

/** Ticks every second while `active`, returning the current epoch milliseconds. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])
  return now
}
