/**======> Reference By Comment <======
 * ===> 01 - Daily Brief & Metrics
 * ===> 02 - Completion & Deadlines
 */

import { useId, type ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, ChartNoAxesColumn, CircleCheck, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button, Card, CardHeader } from '@/components/ui'
import type { DayBucket, WorkspaceStats } from '@/lib/derive'
import { STATUS_META } from '@/lib/meta'
import type { Issue, Status } from '@/lib/types'
import { cn, formatDate, pluralize } from '@/lib/utils'
import { DashboardMotionIcon, GreetingCompanion } from './dashboard-motion'

//=====> Daily Brief & Metrics <=====//

export function WidgetLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="dashboard-widget-link inline-flex items-center gap-1.5 rounded-control px-2 py-1.5 text-[11px] font-medium text-fg-muted">
      {children}
      <ArrowUpRight aria-hidden="true" className="size-3.5" />
    </Link>
  )
}

export function WidgetIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="dashboard-widget-icon grid size-8 shrink-0 place-items-center rounded-control border border-line">
    <Icon aria-hidden="true" className="size-4" />
  </span>
}

export function DashboardBrief({ title, date, stats, actions }: {
  title: string
  date: string
  stats: WorkspaceStats
  actions: ReactNode
}) {
  return (
    <Card className="dashboard-brief grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:gap-6">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-xs font-medium text-fg-muted">
          <CalendarDays aria-hidden="true" className="size-4 text-accent" />
          <time dateTime={date}>{formatDate(date, 'long')}</time>
        </div>
        <h1 className="mt-2 font-display text-[clamp(1.55rem,3vw,2.25rem)] leading-tight font-semibold tracking-[-0.04em] text-fg">{title}</h1>
        <p className="mt-1 text-[12px] leading-5 text-fg-muted">
          {stats.open > 0 ? `${pluralize(stats.open, 'task')} open across your workspace.` : 'Your task list is clear.'}
        </p>
      </div>
      <GreetingCompanion />
      <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1">{actions}</div>
    </Card>
  )
}

function MetricChart({ values, label, bars }: { values: number[]; label: string; bars?: boolean }) {
  const gradient = useId()
  const max = Math.max(1, ...values)
  const points = values.map((value, index) => ({
    x: 3 + index * 94 / Math.max(1, values.length - 1),
    y: 40 - value / max * 34,
  }))
  const line = points.map(({ x, y }, index) => {
    const prior = points[index - 1]
    if (!prior) return `M${x},${y}`
    const middle = (prior.x + x) / 2
    return `C${middle},${prior.y} ${middle},${y} ${x},${y}`
  }).join(' ')
  return (
    <svg viewBox="0 0 100 44" className="dashboard-metric-chart h-10 w-full" role="img" aria-label={`${label}: ${values.join(', ') || 'no data'}`}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {bars ? values.map((value, index) => {
        const width = 100 / Math.max(1, values.length)
        const height = value / max * 31
        return <rect key={index} className="dashboard-metric-bar" x={index * width + 1} y={40 - height} width={Math.max(1, width - 3)} height={height} rx="2" fill="currentColor" />
      }) : points.length > 0 && (
        <>
          <path className="dashboard-metric-area" d={`${line} L${points.at(-1)?.x},43 L3,43 Z`} fill={`url(#${gradient})`} />
          <path className="dashboard-metric-line" d={line} pathLength="1" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

export function DashboardMetric({ label, value, caption, icon, to, kind, series, chartLabel }: {
  label: string
  value: number
  caption: string
  icon: LucideIcon
  to: string
  kind: 'tasks' | 'dates' | 'done' | 'projects'
  series: number[]
  chartLabel: string
}) {
  return (
    <Link to={to} aria-label={`${label}, ${value}`} data-kind={kind}
      className="dashboard-metric material-panel grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5 rounded-card border border-line bg-surface/90 p-3.5">
      <DashboardMotionIcon icon={icon} kind={kind} />
      <span className="min-w-0">
        <span className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-fg-muted">
          {label} <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-fg-subtle" />
        </span>
        <span className="mt-1 block text-[25px] leading-none font-semibold tracking-tight text-fg tabular-nums">{value}</span>
        <span className="mt-1.5 block text-[10px] leading-4 text-fg-muted">{caption}</span>
      </span>
      <span className="dashboard-metric-trend">
        <MetricChart values={series} label={chartLabel} bars={kind === 'projects'} />
      </span>
    </Link>
  )
}

//=====> Completion & Deadlines <=====//

const STATUS_COLORS: Record<Status, string> = {
  backlog: 'bg-fg-subtle/60',
  todo: 'bg-fg-muted/70',
  in_progress: 'bg-warn',
  done: 'bg-accent',
}

export function CompletionWidget({ series, donePercent, buckets }: {
  series: DayBucket[]
  donePercent: number
  buckets: { status: Status; count: number }[]
}) {
  const completed = series.reduce((total, day) => total + day.count, 0)
  const maxCount = Math.max(1, ...series.map((day) => day.count))
  return (
    <Card aria-label="Completion trend" className="flex flex-col">
      <CardHeader title="Completion trend" icon={<WidgetIcon icon={ChartNoAxesColumn} />} />
      <div className="flex flex-1 flex-col px-4 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-3">
          <div>
            <p className="text-[27px] leading-none font-semibold tabular-nums">{completed}</p>
            <p className="mt-1 text-[11px] text-fg-muted">Completed in the last 7 days</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted">
            <CircleCheck aria-hidden="true" className="size-3.5 text-ok" /> {donePercent}% of all tasks
          </span>
        </div>
        <ol aria-label="Daily completions" className="dashboard-inset grid flex-1 grid-cols-7 gap-1.5 rounded-control border border-line p-2.5">
          {series.map((day) => (
            <li
              key={day.date}
              title={`${pluralize(day.count, 'task')} completed · ${formatDate(day.date)}`}
              aria-label={`${formatDate(day.date)}, ${pluralize(day.count, 'task')} completed`}
              className="grid min-w-0 grid-rows-[auto_minmax(3.25rem,1fr)_auto] justify-items-center gap-1"
            >
              <span className="text-[10px] text-fg-subtle tabular-nums">{day.count}</span>
              <span className="dashboard-chart-track flex w-full items-end overflow-hidden rounded-control" aria-hidden="true">
                <span
                  data-today={day.isToday ? '' : undefined}
                  className="dashboard-chart-fill w-full rounded-control"
                  style={{ height: day.count > 0 ? Math.max(5, day.count / maxCount * 100) + '%' : '0%' }}
                />
              </span>
              <span className={cn('text-[10px] font-medium', day.isToday ? 'text-fg' : 'text-fg-subtle')}>{day.label}</span>
            </li>
          ))}
        </ol>
        <ul aria-label="Workspace task status totals" className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
          {buckets.map(({ status, count }) => (
            <li key={status} className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted">
              <span aria-hidden="true" className={cn('size-1.5 rounded-full', STATUS_COLORS[status])} />
              {STATUS_META[status].label} <span className="font-medium text-fg tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

export function DeadlineWidget({ items, projectNames, openIssue }: {
  items: (Issue & { dueDate: string })[]
  projectNames: Map<string, string>
  openIssue: (id: string) => void
}) {
  return (
    <Card aria-label="Upcoming deadlines">
      <CardHeader title="Upcoming" hint="Next 7 days" icon={<WidgetIcon icon={CalendarDays} />} action={<WidgetLink to="/calendar">Calendar</WidgetLink>} />
      {items.length > 0 ? (
        <ul className="space-y-1 px-3 pb-3">
          {items.map((issue) => (
            <li key={issue.id}>
              <Button variant="ghost" className="dashboard-widget-link h-auto min-h-11 w-full justify-start gap-3 p-1.5 text-start" onClick={() => openIssue(issue.id)}>
                <time dateTime={issue.dueDate} className="dashboard-inset flex min-w-13 shrink-0 items-center justify-center rounded-control border border-line px-2 py-1.5 text-[11px] text-fg-muted">
                  {formatDate(issue.dueDate)}
                </time>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-fg">{issue.title}</span>
                  <span className="block truncate text-[10px] text-fg-subtle">{(issue.projectId && projectNames.get(issue.projectId)) || issue.key}</span>
                </span>
                <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-fg-subtle" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 pb-4 text-[12px] text-fg-muted">No open tasks are due in the next seven days.</p>
      )}
    </Card>
  )
}
