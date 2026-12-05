/**======> Reference By Comment <======
 * ===> 01 - Status Reordering Grip
 */

import { GripVertical } from 'lucide-react'
import { IconButton } from '@/components/ui'
import type { WorkflowStatus } from '@/lib/types'
import { usePointerSort } from '@/lib/use-pointer-sort'

//=====> Status Reordering Grip <=====//

export function useStatusSort(statuses: readonly WorkflowStatus[], options: {
  selector: string
  onReorder?: (id: string, targetId: string) => void
  horizontalScrollId?: string
}) {
  const { selector, onReorder, horizontalScrollId } = options
  const sort = usePointerSort({
    itemSelector: selector,
    horizontalScrollId,
    onReorder: (id, target) => onReorder?.(id, target),
  })

  function grip(status: WorkflowStatus) {
    if (!onReorder) return null
    return (
      <IconButton label={`Reorder ${status.label}`} title="Drag or use arrow keys to reorder"
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        size="sm" className="shrink-0 touch-none cursor-grab active:cursor-grabbing"
        {...sort.handleProps(status.id)}
        onKeyDown={(event) => {
          const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
          const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }
          const step = steps[event.key]
          if (!step) return
          event.preventDefault()
          const index = statuses.findIndex(({ id }) => id === status.id)
          const target = statuses[index + step]
          if (target) onReorder(status.id, target.id)
        }}
      >
        <GripVertical className="size-4" />
      </IconButton>
    )
  }

  return { ...sort, grip, label: statuses.find(({ id }) => id === sort.draggingId)?.label ?? 'Status' }
}
