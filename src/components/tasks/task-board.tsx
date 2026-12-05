/**======> Reference By Comment <======
 * ===> 01 - Imports & Contract
 * ===> 02 - Task Board
 */

//=====> Imports & Contract <=====//

import { useId, type ReactNode } from 'react'
import { GripVertical, Plus } from 'lucide-react'

import { useStatusSort } from './status-order-grip'
import { DragOverlay } from '@/components/drag-overlay'
import { StatusIcon } from '@/components/issues/issue-bits'
import { Card, IconButton, Select } from '@/components/ui'
import { TASK_BOARD_SORTS, type TaskBoardSort } from '@/lib/derive'
import type { WorkflowStatus } from '@/lib/types'
import { usePointerSort } from '@/lib/use-pointer-sort'
import { cn } from '@/lib/utils'
import { ActionButton } from '@/components/sdk-controls'

type BoardTask = { id: string; title: string; key?: string }

//=====> Task Board <=====//

export function TaskBoardSortPicker({ value, onChange, available }: {
  value: TaskBoardSort
  onChange: (sort: TaskBoardSort) => void
  available?: readonly TaskBoardSort[]
}) {
  const choices = available ? TASK_BOARD_SORTS.filter(option => available.includes(option.value)) : TASK_BOARD_SORTS
  return (
    <Select className="h-8 w-32 text-[12.5px]" aria-label="Sort board cards" value={value}
      onValueChange={(selectedValue) => {
        const sort = choices.find(option => option.value === selectedValue)
        if (sort) onChange(sort.value)
      }}>
      {choices.map((sort) => <option key={sort.value} value={sort.value}>{sort.label}</option>)}
    </Select>
  )
}

export function TaskBoard<Task extends BoardTask>({
  tasks, statuses, visibleStatus = 'all', statusOf, onOpen, onAdd, onMove, onStatusReorder, metadata, label,
}: {
  tasks: readonly Task[]
  statuses: readonly WorkflowStatus[]
  visibleStatus?: string
  statusOf: (task: Task) => string
  onOpen?: (task: Task) => void
  onAdd?: (status: WorkflowStatus) => void
  onStatusReorder?: (id: string, targetId: string) => void
  onMove?: (task: Task, destination: WorkflowStatus) => void
  metadata?: (task: Task) => ReactNode
  label?: string
}) {
  const boardId = useId()
  const { handleProps, draggingId, overId, pointer } = usePointerSort({
    itemSelector: `[data-task-board="${boardId}"] [data-board-column]`,
    horizontalScrollId: boardId,
    canDrop: (id, targetId) => {
      const task = tasks.find((entry) => entry.id === id)
      return !!onMove && !!task && statusOf(task) !== targetId
    },
    onReorder: (id, targetId) => {
      const task = tasks.find((entry) => entry.id === id)
      const destination = statuses.find((entry) => entry.id === targetId)
      if (task && destination) onMove?.(task, destination)
    },
  })
  const order = useStatusSort(statuses, {
    selector: `[data-task-board="${boardId}"] [data-board-column]`,
    horizontalScrollId: boardId,
    onReorder: onStatusReorder,
  })
  const dragged = tasks.find((task) => task.id === draggingId)
  const visibleColumns = visibleStatus === 'all' ? statuses : statuses.filter(({ id }) => id === visibleStatus)

  return (
    <>
      <section id={boardId} data-task-board={boardId} aria-label={label ?? 'Task board'} className="flex gap-3 overflow-x-auto pb-2">
        {visibleColumns.map((status) => {
          const columnTasks = tasks.filter((task) => statusOf(task) === status.id)
          return (
            <Card key={status.id} data-board-column data-sort-id={status.id}
              className={cn('w-64 shrink-0 p-3', (overId === status.id || order.overId === status.id) && 'border-accent bg-accent/5',
                order.draggingId === status.id && 'opacity-55')}>
              <div className="mb-3 flex items-center gap-2">
                {order.grip(status)}
                <StatusIcon status={status.role} />
                <h2 className="flex-1 text-sm font-medium">{status.label}</h2>
                <span className="text-[10px] text-fg-subtle tabular-nums">{columnTasks.length}</span>
                {onAdd && !onStatusReorder && <IconButton label={`New ${status.label} issue`} onClick={() => onAdd(status)}>
                  <Plus className="size-3.5" />
                </IconButton>}
              </div>
              <div className="space-y-2">
                {columnTasks.map((task) => {
                  const identifier = task.key ?? task.title
                  const heading = <>{task.key && <span className="block text-[10px] leading-4 text-fg-subtle">{task.key}</span>}{task.title}</>
                  return (
                    <div key={task.id} className={cn('material-panel rounded-control border bg-surface-2/80 p-2', draggingId === task.id && 'opacity-55')}>
                      <div className={cn('flex items-start gap-1.5', (onMove || metadata) && 'mb-2')}>
                        {onMove && !onStatusReorder && <IconButton label={`Drag ${identifier}`} className="size-7 touch-none cursor-grab active:cursor-grabbing" {...handleProps(task.id)}>
                          <GripVertical className="size-4" />
                        </IconButton>}
                        {onOpen ? (
                          <ActionButton type="button" className="min-w-0 flex-1 rounded-control text-start text-[12px] leading-4 focus-visible:outline-2 focus-visible:outline-accent"
                            onClick={() => onOpen(task)}>{heading}</ActionButton>
                        ) : <p className="min-w-0 flex-1 text-[12px] leading-4">{heading}</p>}
                      </div>
                      {metadata?.(task)}
                      {onMove && !onStatusReorder && <Select className={cn('h-7 w-full text-[11px]', metadata && 'mt-2')}
                        aria-label={`Move ${identifier} to status`} value={status.id} onValueChange={(selectedValue) => {
                          const destination = statuses.find((option) => option.id === selectedValue)
                          if (destination && destination.id !== status.id) onMove(task, destination)
                        }}>
                        {statuses.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                      </Select>}
                    </div>
                  )
                })}
              </div>
            </Card>
          )
        })}
      </section>
      {onStatusReorder && <DragOverlay pointer={order.pointer} label={order.label} />}
      <DragOverlay pointer={pointer} label={dragged ? [dragged.key, dragged.title].filter(Boolean).join(' · ') : 'Task'} />
    </>
  )
}
