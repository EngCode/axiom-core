/**======> Reference By Comment <======
 * ===> 01 - Imports & Contract
 * ===> 02 - Task Board
 */

//=====> Imports & Contract <=====//

import { useId, type ReactNode } from 'react'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { ArrowRightLeft, GripVertical, Plus } from 'lucide-react'

import { useStatusSort } from './status-order-grip'
import { DragOverlay } from '@/components/drag-overlay'
import { StatusIcon } from '@/components/issues/issue-bits'
import { Button, IconButton, Select } from '@/components/ui'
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
    <Select controlSize="sm" className="w-32" aria-label="Sort board cards" value={value}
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
      <section id={boardId} data-task-board={boardId} aria-label={label ?? 'Task board'} tabIndex={0}
        className="slim-scroll flex items-start gap-3 overflow-x-auto px-px pt-px pb-2 focus-visible:outline-offset-[-2px]">
        {visibleColumns.map((status) => {
          const columnTasks = tasks.filter((task) => statusOf(task) === status.id)
          return (
            <section key={status.id} data-board-column data-sort-id={status.id} aria-label={status.label}
              className={cn('w-[min(16.5rem,100%)] shrink-0 rounded-card border border-line bg-canvas/65',
                (overId === status.id || order.overId === status.id) && 'border-accent bg-accent-soft',
                order.draggingId === status.id && 'opacity-55')}>
              <div className="flex min-h-11 items-center gap-2 border-b border-line px-3 py-1">
                {order.grip(status)}
                <StatusIcon status={status.role} className="shrink-0" />
                <h2 className="min-w-0 flex-1 wrap-anywhere text-[13px] font-semibold">{status.label}</h2>
                <span className="rounded-control bg-surface-2 px-1.5 text-[11px] text-fg-muted tabular-nums">{columnTasks.length}</span>
              </div>
              <div className="space-y-2 p-2">
                {columnTasks.map((task) => {
                  const identifier = task.key ?? task.title
                  return (
                    <div key={task.id} className={cn('rounded-control border border-line bg-surface p-2.5', draggingId === task.id && 'opacity-55')}>
                      {onOpen ? (
                        <ActionButton type="button" className="block w-full rounded-control text-start wrap-anywhere text-[13px] leading-5 font-medium hover:text-accent"
                          onClick={() => onOpen(task)}>{task.title}</ActionButton>
                      ) : <p className="wrap-anywhere text-[13px] leading-5 font-medium">{task.title}</p>}
                      {(task.key || metadata || (onMove && !onStatusReorder)) && (
                        <div className="mt-1.5 flex items-end justify-between gap-1">
                          <div className="min-w-0 space-y-1">
                            {task.key && <p className="text-[11px] text-fg-subtle">{task.key}</p>}
                            {metadata?.(task)}
                          </div>
                          {onMove && !onStatusReorder && (
                            <div className="flex shrink-0">
                              <IconButton size="sm" label={`Drag ${identifier}`} className="touch-none cursor-grab active:cursor-grabbing" {...handleProps(task.id)}>
                                <GripVertical aria-hidden="true" className="size-4" />
                              </IconButton>
                              <Menu modal={false}>
                                <MenuTrigger data-axiom-control="" aria-label={`Move ${identifier} to status`} title={`Move ${identifier} to status`}
                                  className="grid size-9 place-items-center rounded-control text-fg-subtle hover:bg-surface-2 hover:text-fg">
                                  <ArrowRightLeft aria-hidden="true" className="size-3.5" />
                                </MenuTrigger>
                                <MenuContent align="end" sideOffset={4}
                                  className="material-dialog z-[70] min-w-36 rounded-control border border-line bg-surface p-1 shadow-lg">
                                  {statuses.filter((option) => option.id !== status.id).map((option) => (
                                    <MenuItem key={option.id} onSelect={() => onMove(task, option)}
                                      className="flex min-h-9 items-center gap-2 rounded-control px-2 text-xs data-highlighted:bg-surface-2">
                                      <StatusIcon status={option.role} className="shrink-0" /> {option.label}
                                    </MenuItem>
                                  ))}
                                </MenuContent>
                              </Menu>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
                {onAdd && !onStatusReorder && (
                  <Button size="sm" variant="ghost" className="w-full justify-start" aria-label={`New ${status.label} issue`} onClick={() => onAdd(status)}>
                    <Plus aria-hidden="true" className="size-3.5" /> Add task
                  </Button>
                )}
              </div>
            </section>
          )
        })}
      </section>
      {onStatusReorder && <DragOverlay pointer={order.pointer} label={order.label} />}
      <DragOverlay pointer={pointer} label={dragged ? [dragged.key, dragged.title].filter(Boolean).join(' · ') : 'Task'} />
    </>
  )
}
