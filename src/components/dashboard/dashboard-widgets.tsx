/**======> Reference By Comment <======
 * ===> 01 - Dashboard Lists
 * ===> 02 - Daily Brief & Metrics
 */

import { useId, type ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Card, CardHeader } from '@/components/ui'
import { StatisticCard, type StatisticTone } from '@/components/statistic-card'
import type { WorkspaceStats } from '@/lib/derive'
import { formatDate, pluralize } from '@/lib/utils'
import { DashboardMotionIcon, GreetingCompanion } from './dashboard-motion'

//=====> Dashboard Lists <=====//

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

export function DashboardListHeader({ title, icon, action }: { title: string; icon: LucideIcon; action?: ReactNode }) {
  return <CardHeader title={title} icon={<WidgetIcon icon={icon} />} action={action} className="dashboard-widget-header border-b border-line/70" />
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
      <DashboardListHeader title={title} icon={icon} action={<WidgetLink to={to}>View all</WidgetLink>} />
      {items.length ? (
        <ul className="mx-4 my-2 divide-y divide-line/60">
          {items.map(({ to: itemPath, name, detail, icon: Icon }) => (
            <li key={itemPath}>
              <Link to={itemPath} className="dashboard-widget-link flex min-h-10 items-center gap-2.5 rounded-control px-2.5 py-1.5">
                <DashboardRowIcon icon={Icon} />
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-fg" title={name}>{name}</span>
                <span className="shrink-0 text-end text-[11px] text-fg-muted">{detail}</span>
                <ArrowUpRight aria-hidden="true" className="size-3 shrink-0 text-fg-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="px-4 py-4 text-xs text-fg-muted">{empty}</p>}
    </Card>
  )
}

export function DashboardRowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="dashboard-inset grid size-7 shrink-0 place-items-center rounded-control border border-line text-fg-muted">
    <Icon aria-hidden="true" className="size-3.5" />
  </span>
}

//=====> Daily Brief & Metrics <=====//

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
          <path className="dashboard-metric-line" d={line} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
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
  const tones: Record<typeof kind, StatisticTone> = { tasks: 'accent', dates: 'warning', done: 'success', projects: 'info' }
  return (
    <StatisticCard className="dashboard-metric" label={label} value={value} caption={caption} to={to} tone={tones[kind]}
      icon={<DashboardMotionIcon icon={icon} kind={kind} />}
      chart={<span className="dashboard-metric-trend"><MetricChart values={series} label={chartLabel} /></span>} />
  )
}
