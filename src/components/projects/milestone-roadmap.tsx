/**======> Reference By Comment <======
 * ===> 01 - Roadmap Summary
 * ===> 02 - Milestone Roadmap
 */

import type { ReactNode } from 'react'
import { CalendarDays, Check, Clock3, Flag, History, Plus, Route } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, EmptyState } from '@/components/ui'
import { MilestoneCard, type MilestoneCheckpoint } from './milestone-card'
import { daysFromToday, formatDate } from '@/lib/utils'

//=====> Roadmap Summary <=====//

function MilestoneSummary({ milestones, next }: { milestones: MilestoneCheckpoint[]; next?: MilestoneCheckpoint }) {
  const completed = milestones.filter(({ status }) => status === 'done').length
  const open = milestones.length - completed
  const overdue = milestones.filter(({ status, dueDate }) => status === 'open' && dueDate && daysFromToday(dueDate) < 0).length
  const stats = [
    { label: 'Open', value: open, icon: Flag },
    { label: 'Complete', value: completed, icon: Check },
    { label: 'Overdue', value: overdue, icon: Clock3 },
  ]
  return (
    <Card className="milestone-summary grid overflow-hidden lg:grid-cols-[minmax(0,1.45fr)_minmax(17rem,1fr)]">
      <div className="relative flex min-w-0 flex-col justify-center px-5 py-5 sm:px-6">
        <span className="inline-flex items-center gap-2 text-[11px] font-medium text-fg-muted">
          <CalendarDays aria-hidden="true" className="size-4 text-accent" /> Next checkpoint
        </span>
        <p className="mt-2 break-words text-[clamp(1.15rem,2.6vw,1.65rem)] leading-tight font-semibold tracking-tight text-fg">
          {next?.title ?? (milestones.length ? 'All milestones complete' : 'No milestones scheduled')}
        </p>
        {next?.dueDate && <time dateTime={next.dueDate} className="mt-1.5 text-xs text-fg-muted">{formatDate(next.dueDate, 'long')}</time>}
        {next && !next.dueDate && <span className="mt-1.5 text-xs text-fg-muted">No due date</span>}
      </div>
      <dl className="grid grid-cols-3 divide-x divide-line border-t border-line bg-canvas/30 rtl:divide-x-reverse lg:border-s lg:border-t-0">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="grid content-center gap-1 px-3 py-3 sm:px-4">
            <dt className="flex items-center gap-1.5 text-[10.5px] text-fg-muted">
              <Icon aria-hidden="true" className="size-3.5 shrink-0 text-accent" /> {label}
            </dt>
            <dd className="text-[22px] leading-none font-semibold tabular-nums text-fg">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

//=====> Milestone Roadmap <=====//

export function MilestoneRoadmap({ milestones, activity, activityPath, onCreate, onEdit, onToggle, onOpenTask }: {
  milestones: MilestoneCheckpoint[]
  activity: ReactNode
  activityPath: string
  onCreate?: () => void
  onEdit?: (id: string) => void
  onToggle?: (id: string) => void
  onOpenTask?: (id: string) => void
}) {
  const ordered = [...milestones].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'open' ? -1 : 1
    return (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31')
  })
  const open = ordered.filter(({ status }) => status === 'open')
  const next = open.find(({ dueDate }) => dueDate && daysFromToday(dueDate) >= 0) ?? open[0]

  return (
    <section aria-labelledby="milestone-roadmap-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="milestone-roadmap-heading" className="flex items-center gap-2 text-[20px] font-semibold tracking-tight text-fg">
          <Route aria-hidden="true" className="size-5 text-accent" /> Milestone roadmap
        </h2>
        {onCreate && <Button variant="primary" onClick={onCreate}><Plus aria-hidden="true" className="size-4" /> New milestone</Button>}
      </div>
      <MilestoneSummary milestones={milestones} next={next} />
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.42fr)]">
        {ordered.length ? (
          <ol className="milestone-rail space-y-3">
            {ordered.map((milestone) => (
              <li key={milestone.id} className="milestone-rail-item" data-checkpoint={milestone.status === 'done' ? 'complete' : next?.id === milestone.id ? 'next' : 'upcoming'}>
                <MilestoneCard milestone={milestone} next={next?.id === milestone.id}
                  onEdit={onEdit && (() => onEdit(milestone.id))}
                  onToggle={onToggle && (() => onToggle(milestone.id))}
                  onOpenTask={onOpenTask} />
              </li>
            ))}
          </ol>
        ) : (
          <Card>
            <EmptyState icon={<Flag aria-hidden="true" className="size-4" />} title="No milestones yet"
              description={onCreate ? 'Add a checkpoint and link the tasks that move it forward.' : 'Milestones appear here when a project member creates them.'} />
          </Card>
        )}
        <Card className="min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-fg">
              <History aria-hidden="true" className="size-4 text-accent" /> Recent activity
            </h3>
            <Link to={activityPath} className="shrink-0 text-[11px] text-accent">View all</Link>
          </div>
          <div className="px-4 pb-1">{activity}</div>
        </Card>
      </div>
    </section>
  )
}
