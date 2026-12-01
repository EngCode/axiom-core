/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Task Status Section
 */

//=====> Imports <=====//

import { useState, type ReactNode } from 'react'
import { ChevronRight, Plus } from 'lucide-react'

import { StatusIcon } from '@/components/issues/issue-bits'
import { Card, IconButton } from '@/components/ui'
import { STATUS_META } from '@/lib/meta'
import type { WorkflowStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

//=====> Task Status Section <=====//

export function TaskStatusSection({ status, count, subtasks = 0, onAdd, children, orderGrip, orderTarget, orderDragging }: {
  status: WorkflowStatus
  count: number
  subtasks?: number
  onAdd?: () => void
  children: ReactNode
  orderGrip?: ReactNode
  orderTarget?: boolean
  orderDragging?: boolean
}) {
  const [collapsed, setCollapsed] = useState(false)
  if (!count && !orderGrip) return null

  return (
    <Card data-status-section data-sort-id={status.id}
      className={cn(orderTarget && 'border-accent bg-accent/5', orderDragging && 'opacity-55')}>
      <div className="flex items-center gap-2 px-3 py-2">
        {orderGrip}
        {count > 0 && <IconButton label={`${collapsed ? 'Expand' : 'Collapse'} ${status.label}`} className="size-7"
          aria-expanded={!collapsed} onClick={() => setCollapsed((value) => !value)}>
          <ChevronRight className={cn('size-3.5', !collapsed && 'rotate-90')} />
        </IconButton>}
        <StatusIcon status={status.role} />
        <h2 className="text-[12.5px] font-medium text-fg">{status.label}</h2>
        <span className="text-[10.5px] text-fg-subtle tabular-nums">{count}</span>
        {subtasks > 0 && <span className="text-[10.5px] text-fg-subtle/70">· {subtasks} subtask{subtasks === 1 ? '' : 's'}</span>}
        <span className="hidden text-[10.5px] text-fg-subtle/70 sm:inline">· {STATUS_META[status.role].hint}</span>
        {onAdd && <IconButton label={`New ${status.label.toLowerCase()} issue`} onClick={onAdd} className="ms-auto size-7">
          <Plus className="size-3.5" />
        </IconButton>}
      </div>
      {count > 0 && !collapsed && <div className="border-t border-line/60">{children}</div>}
    </Card>
  )
}
