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

export function DashboardResourceWidget({ title, icon, to, items, empty }: {
  title: string
  icon: LucideIcon
  to: string
  items: { to: string; name: string; detail: string; icon: LucideIcon }[]
  empty?: string
}) {
  return (
    <Card aria-label={title} className="min-w-0">
      <CardHeader title={title} icon={<WidgetIcon icon={icon} />} action={<WidgetLink to={to}>View all</WidgetLink>} />
      {items.length ? (
        <ul className="mx-3 mb-3 divide-y divide-line/60">
          {items.map(({ to: itemPath, name, detail, icon: Icon }) => (
            <li key={itemPath}>
              <Link to={itemPath} className="dashboard-widget-link flex min-h-10 items-center gap-2.5 rounded-control px-2 py-1.5">
                <Icon aria-hidden="true" className="size-4 shrink-0 text-fg-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-fg" title={name}>{name}</span>
                  <span className="block truncate text-[10px] text-fg-subtle">{detail}</span>
                </span>
                <ArrowUpRight aria-hidden="true" className="size-3 shrink-0 text-fg-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="px-4 pb-4 text-xs text-fg-muted">{empty}</p>}
    </Card>
  )
}

export function DashboardBrief({ title, date, stats, actions }: {
  title: string
  date: string
  stats: WorkspaceStats
  actions: ReactNode
}) {
  return (
    <Card className="dashboard-brief grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4 sm:px-6 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-4">
      <GreetingCompanion />
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-xs font-medium text-fg-muted">
          <CalendarDays aria-hidden="true" className="size-4 text-accent" />
          <time dateTime={date}>{formatDate(date, 'long')}</time>
        </div>
        <h1 className="mt-1 font-display text-[clamp(1.1rem,2vw,1.55rem)] leading-tight font-semibold tracking-tight text-fg">{title}</h1>
        <p className="mt-1 text-[12px] leading-5 text-fg-muted">
          {stats.open > 0 ? `${pluralize(stats.open, 'task')} open across your workspace.` : 'Your task list is clear.'}
        </p>
      </div>
      <div className="col-span-2 flex flex-wrap gap-2 lg:col-span-1">{actions}</div>
    </Card>
  )
}

function MetricChart({ values, label }: { values: number[]; label: string }) {
  const gradient = useId()
  const max = Math.max(1, ...values)
  const samples = values.length === 1 ? [values[0], values[0]] : values
  const points = samples.map((value, index) => ({
    x: index * 100 / Math.max(1, samples.length - 1),
    y: 40 - value / max * 30,
  }))
  const line = points.map(({ x, y }, index) => {
    const prior = points[index - 1]
    if (!prior) return `M${x},${y}`
    const middle = (prior.x + x) / 2
    return `C${middle},${prior.y} ${middle},${y} ${x},${y}`
  }).join(' ')
  return (
    <svg viewBox="0 0 100 46" preserveAspectRatio="none" className="dashboard-metric-chart size-full" role="img" aria-label={`${label}: ${values.join(', ') || 'no data'}`}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".3" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".025" />
        </linearGradient>
      </defs>
      {points.length > 0 && (
        <>
          <path className="dashboard-metric-area" d={`${line} L100,46 L0,46 Z`} fill={`url(#${gradient})`} />
          <path className="dashboard-metric-line" d={line} pathLength="1" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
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
        <span className="text-[11px] font-medium text-fg-muted">{label}</span>
        <span className="mt-1 block text-[25px] leading-none font-semibold tracking-tight text-fg tabular-nums">{value}</span>
        <span className="mt-1.5 block text-[10px] leading-4 text-fg-muted">{caption}</span>
      </span>
      <ArrowUpRight aria-hidden="true" className="dashboard-metric-arrow size-3.5 text-fg-subtle" />
      <span className="dashboard-metric-trend">
        <MetricChart values={series} label={chartLabel} />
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
