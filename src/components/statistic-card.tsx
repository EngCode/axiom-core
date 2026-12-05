import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'

export type StatisticTone = 'accent' | 'info' | 'success' | 'warning' | 'danger'

export function StatisticCard({ label, value, caption, icon, tone = 'accent', to, chart, className }: {
  label: string
  value: number | string
  caption?: string
  icon: ReactNode
  tone?: StatisticTone
  to?: string
  chart?: ReactNode
  className?: string
}) {
  const classes = cn('statistic-card material-panel grid min-w-0 items-center gap-2.5 rounded-card border', className)
  const content = (
    <>
      <span aria-hidden="true" className="statistic-icon grid size-9 place-items-center rounded-control border border-line">{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs leading-tight font-semibold text-fg">{label}</span>
        {caption && <span className="mt-0.5 block text-[10px] leading-4 text-fg-muted">{caption}</span>}
      </span>
      <span className="statistic-value text-end leading-none font-semibold tracking-tight text-fg tabular-nums">{value}</span>
      {chart}
    </>
  )

  return to ? (
    <Link to={to} aria-label={`${label}, ${value}`} data-tone={tone} className={classes}>{content}</Link>
  ) : <div data-tone={tone} className={classes}>{content}</div>
}
