/**======> Reference By Comment <======
 * ===> 01 - Project Overview Panels
 */

import { Link, type To } from 'react-router-dom'
import { CheckCircle2, CircleDashed, Clock3, PlayCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardHeader, EmptyState, Progress } from '@/components/ui'
import { StatisticCard, type StatisticTone } from '@/components/statistic-card'
import { daysFromToday, formatDate, localISODate, pluralize } from '@/lib/utils'
import type { Status } from '@/lib/types'

//=====> Project Overview Panels <=====//

type ProjectTask = { status: Status; dueDate: string | null }

export function ProjectStats({ tasks }: { tasks: readonly ProjectTask[] }) {
  const open = tasks.filter(({ status }) => status !== 'done')
  const done = tasks.length - open.length
  const today = localISODate()
  const active = open.filter(({ status }) => status === 'in_progress')
  const overdue = open.flatMap(({ dueDate }) => dueDate && dueDate < today ? [-daysFromToday(dueDate)] : [])
  const distribution = (label: string, points: [string, number][]) => ({ label, distribution: true, points: points.map(([label, value]) => ({ label, value })) })
  const dueMix = (entries: readonly ProjectTask[]) => {
    const dated = entries.filter(({ dueDate }) => dueDate !== null).length
    return distribution('Task due date breakdown', [['With due date', dated], ['Without due date', entries.length - dated]])
  }
  const stats = [
    { label: 'Open', value: open.length, caption: `${tasks.length} total`, icon: CircleDashed, tone: 'accent', chart: distribution('Open tasks by status', [
      ['Backlog', open.filter(({ status }) => status === 'backlog').length], ['To do', open.filter(({ status }) => status === 'todo').length], ['In progress', active.length],
    ]) },
    { label: 'In progress', value: active.length, caption: 'In active work', icon: PlayCircle, tone: 'info', chart: dueMix(active) },
    { label: 'Done', value: done, caption: `${tasks.length ? Math.round(100 * done / tasks.length) : 0}% complete`, icon: CheckCircle2, tone: 'success', chart: dueMix(tasks.filter(({ status }) => status === 'done')) },
    { label: 'Overdue', value: overdue.length, caption: overdue.length ? 'Needs attention' : 'Nothing late', icon: Clock3, tone: 'warning', chart: distribution('Open tasks by time overdue', [
      ['1–7 days', overdue.filter((days) => days <= 7).length], ['8–30 days', overdue.filter((days) => days > 7 && days <= 30).length], ['31+ days', overdue.filter((days) => days > 30).length],
    ]) },
  ] satisfies { label: string; value: number; caption: string; icon: typeof CircleDashed; tone: StatisticTone; chart: ReturnType<typeof distribution> }[]
  return (
    <section aria-label="Project statistics" className="statistic-grid grid sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ icon: Icon, ...stat }) => (
        <StatisticCard key={stat.label} {...stat} icon={<Icon className="size-4" />} />
      ))}
    </section>
  )
}

export function BlockedTasksLink({ to, count }: { to: To; count: number }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface-2 px-2 py-1 text-xs text-fg-muted hover:border-accent/40 hover:text-fg">
      Blocked <span className="tabular-nums text-fg-subtle">{count}</span>
    </Link>
  )
}

export function ProjectOverviewPanels({ openCount, taskName, taskAction, emptyAction, rows, progressPanel, extra }: {
  openCount: number
  taskName: 'task' | 'issue'
  taskAction: ReactNode
  emptyAction?: ReactNode
  rows: ReactNode
  progressPanel: ReactNode
  extra?: ReactNode
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-hidden">
        <CardHeader title={`Open ${pluralize(2, taskName)}`} hint={`${openCount} ${pluralize(openCount, taskName)}`} action={taskAction} />
        {openCount ? <div className="divide-y divide-line/60 border-t border-line">{rows}</div> : (
          <EmptyState icon={<CheckCircle2 className="size-4" />} title="Nothing open"
            description={`Every ${taskName} in this project is complete.`} action={emptyAction} />
        )}
      </Card>
      <div className="space-y-4">
        {progressPanel}
        {extra}
      </div>
    </div>
  )
}

export function ProjectProgressPanel({ done, total, statusLabel, color, targetDate, details = [] }: {
  done: number
  total: number
  statusLabel?: string
  color?: string
  targetDate: string | null
  details?: { label: string; value: ReactNode }[]
}) {
  const percent = total ? Math.round(done / total * 100) : 0
  return (
    <Card>
      <CardHeader title="Progress" hint={statusLabel} />
      <div className="space-y-3 px-4 pb-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[24px] leading-none font-semibold tracking-[-0.02em] text-fg tabular-nums">{percent}%</span>
          <span className="text-[10.5px] text-fg-subtle">{done}/{total} done</span>
        </div>
        <Progress value={percent} color={color} />
        <dl className="space-y-1.5 text-[11.5px]">
          {[{ label: 'Target', value: targetDate ? formatDate(targetDate, 'long') : 'No date' }, ...details].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between gap-3">
              <dt className="text-fg-subtle">{label}</dt>
              <dd className="text-fg-muted">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  )
}
