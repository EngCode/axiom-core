/**======> Reference By Comment <======
 * ===> 01 - Library Display Values
 */

import type { ScanRootKind } from '@/lib/library/library-types'

//=====> Library Display Values <=====//

export const STATUS_OPTIONS = [
  { value: 'acquired', label: 'Acquired' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'wishlist', label: 'Wishlist' },
  { value: 'downloading', label: 'Downloading' },
  { value: 'dropped', label: 'Dropped' },
]

export const KIND_OPTIONS: { value: ScanRootKind; label: string }[] = [
  { value: 'series', label: 'Series' },
  { value: 'movies', label: 'Movies' },
  { value: 'games', label: 'Games' },
  { value: 'books', label: 'Books' },
  { value: 'music', label: 'Music' },
  { value: 'auto', label: 'Auto-detect' },
]

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** exponent).toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`
}

export function errorMessage(value: unknown): string {
  return value instanceof Error ? value.message : String(value)
}
