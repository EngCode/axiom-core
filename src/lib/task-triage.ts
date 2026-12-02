/**======> Reference By Comment <======
 * ===> 01 - Task Triage Signals
 */

import type { Status } from '@/lib/types'

//=====> Task Triage Signals <=====//

export function isBlockedTask(status: Status, statusLabel: string, labels: string[] = []) {
  const isBlocked = (value: string) => value.trim().toLowerCase() === 'blocked'
  return status !== 'done' && (isBlocked(statusLabel) || labels.some(isBlocked))
}
