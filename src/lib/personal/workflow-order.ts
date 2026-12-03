/**======> Reference By Comment <======
 * ===> 01 - Personal Workflow Status Order
 */

import { STATUS_META, STATUS_ORDER } from '@/lib/meta'
import type { AppState, WorkflowStatus } from '@/lib/types'

//=====> Personal Workflow Status Order <=====//

export function personalWorkflowStatuses(state: Pick<AppState, 'workflowStatuses' | 'workflowStatusOrder'>): WorkflowStatus[] {
  const known = new Map([
    ...STATUS_ORDER.map((role) => ({ id: role, role, label: STATUS_META[role].label })),
    ...(state.workflowStatuses ?? []),
  ].map((status) => [status.id, status]))
  const ordered: WorkflowStatus[] = []

  for (const id of Array.isArray(state.workflowStatusOrder) ? state.workflowStatusOrder : []) {
    const status = known.get(id)
    if (!status) continue
    ordered.push(status)
    known.delete(id)
  }

  return [...ordered, ...known.values()]
}
