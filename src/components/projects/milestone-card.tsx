/**======> Reference By Comment <======
 * ===> 01 - Milestone Card
 */

import { CalendarDays, Check, Circle, Flag, Pencil } from 'lucide-react'
import { ActionButton } from '@/components/sdk-controls'
import { Button, IconButton, Progress } from '@/components/ui'
import type { MilestoneStatus, Status } from '@/lib/types'
import { cn, daysFromToday, formatDate } from '@/lib/utils'

export type MilestoneTask = { id: string; key: string; title: string; status: Status }
export type MilestoneCheckpoint = {
  id: string
  title: string
  status: MilestoneStatus
  dueDate: string | null
  description?: string
  tasks: MilestoneTask[]
}

export function MilestoneCard({ milestone, next, onEdit, onToggle, onOpenTask }: {
  milestone: MilestoneCheckpoint
  next: boolean
  onEdit?: () => void
  onToggle?: () => void
  onOpenTask?: (id: string) => void
}) {
  const done = milestone.status === 'done'
  const completed = milestone.tasks.filter(({ status }) => status === 'done').length
  const total = milestone.tasks.length
  const percent = total ? Math.round(completed / total * 100) : 0
  const overdue = !done && milestone.dueDate && daysFromToday(milestone.dueDate) < 0

  return (
    <article className={cn('material-panel milestone-card rounded-card border border-line bg-surface/90 p-4 sm:p-5', next && 'milestone-card-next')}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
            <span className={cn('milestone-status rounded-full px-2 py-0.5 font-medium', done && 'milestone-status-done', overdue && 'milestone-status-overdue')}>
              {done ? 'Complete' : overdue ? 'Overdue' : next ? 'Next checkpoint' : 'Upcoming'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays aria-hidden="true" className="size-3.5" />
              {milestone.dueDate ? <time dateTime={milestone.dueDate}>{formatDate(milestone.dueDate)}</time> : 'No due date'}
            </span>
          </div>
          <h3 className="mt-2 break-words text-[17px] leading-tight font-semibold tracking-tight text-fg">{milestone.title}</h3>
        </div>
        {onEdit && (
          <IconButton label={`Edit ${milestone.title}`} onClick={onEdit}>
            <Pencil aria-hidden="true" className="size-3.5" />
          </IconButton>
        )}
      </header>
      {milestone.description && <p className="mt-2 text-[12.5px] leading-relaxed text-fg-muted">{milestone.description}</p>}
      <div className="mt-4 rounded-control border border-line bg-canvas/45 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-fg-muted">Linked work</span>
          <span className="text-[10.5px] tabular-nums text-fg-subtle">{total ? `${completed} of ${total} complete` : 'No linked tasks'}</span>
        </div>
        {total > 0 && (
          <>
            <div className="mt-2"><Progress value={percent} color={done ? 'var(--ok)' : undefined} /></div>
            <ul className="mt-2 space-y-0.5">
              {milestone.tasks.map((task) => {
                const TaskIcon = task.status === 'done' ? Check : Circle
                const label = <><TaskIcon aria-hidden="true" className={cn('size-3.5 shrink-0', task.status === 'done' ? 'text-ok' : 'text-fg-subtle')} />
                  <span className="shrink-0 font-mono text-[10px] text-fg-subtle">{task.key}</span>
                  <span className="min-w-0 truncate text-[11.5px] text-fg">{task.title}</span></>
                return (
                  <li key={task.id}>
                    {onOpenTask ? (
                      <ActionButton type="button" title={task.title} onClick={() => onOpenTask(task.id)}
                        className="flex w-full items-center gap-2 rounded-control p-1 text-start hover:bg-surface-2">
                        {label}
                      </ActionButton>
                    ) : <div className="flex items-center gap-2 p-1">{label}</div>}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
      {onToggle && (
        <div className="mt-3 flex justify-end">
          <Button size="sm" variant="ghost" aria-label={`${done ? 'Reopen' : 'Complete'} ${milestone.title}`} onClick={onToggle}>
            {done ? <Flag aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
            {done ? 'Reopen' : 'Mark complete'}
          </Button>
        </div>
      )}
    </article>
  )
}
