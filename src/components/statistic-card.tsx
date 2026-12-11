import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'
import { StatisticChart, type StatisticSeries } from './statistic-chart'

export type StatisticTone = 'accent' | 'info' | 'success' | 'warning' | 'danger'

export function StatisticGrid({ label, columns = 4, children }: { label: string; columns?: 3 | 4; children: ReactNode }) {
  return (
    <section aria-label={label} className="statistic-grid">
      <div className="statistic-grid-cards" data-columns={columns}>
        {children}
        {columns === 4 && (
          <div className="statistic-space-note">
            <span className="statistic-space-orbit" aria-hidden="true"><Sparkles /></span>
            <p>Just here to fill the gap. :D</p>
          </div>
        )}
      </div>
    </section>
  )
}

export function StatisticCard({ label, value, caption, icon, tone = 'accent', to, chart, className }: {
  label: string
  value: number | string
  caption?: string
  icon: ReactNode
  tone?: StatisticTone
  to?: string
  chart?: StatisticSeries
  className?: string
}) {
  const classes = cn('statistic-card material-panel grid min-w-0 items-center gap-2.5 rounded-card border', chart?.points.length && 'statistic-card-charted', className)
  const chartTitle = chart?.points.length ? chart.label : undefined
  const content = (
    <>
      <span aria-hidden="true" className="statistic-icon grid size-9 place-items-center rounded-control border border-line">{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs leading-tight font-semibold text-fg">{label}</span>
        {caption && <span className="mt-0.5 block text-[10px] leading-4 text-fg-muted">{caption}</span>}
      </span>
      <span className="statistic-value text-end leading-none font-semibold tracking-tight text-fg tabular-nums">{value}</span>
      {chart && <StatisticChart {...chart} />}
    </>
  )

  return to ? (
    <Link to={to} aria-label={`${label}, ${value}`} title={chartTitle} data-tone={tone} className={classes}>{content}</Link>
  ) : <div title={chartTitle} data-tone={tone} className={classes}>{content}</div>
}
