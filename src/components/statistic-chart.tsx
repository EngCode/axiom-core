import { useId } from 'react'

export type StatisticSeries = {
  label: string
  points: readonly { label?: string; value: number }[]
  distribution?: boolean
}

export function StatisticChart({ label, points, distribution }: StatisticSeries) {
  const gradient = useId()
  const max = Math.max(1, ...points.map(({ value }) => value))
  const samples = points.length === 1 ? [points[0], points[0]] : points
  const coordinates = samples.map(({ value }, index) => ({
    x: index * 100 / Math.max(1, samples.length - 1), y: 40 - value / max * 30,
  }))
  const line = coordinates.map(({ x, y }, index) => {
    const previous = coordinates[index - 1]
    if (!previous) return `M${x},${y}`
    const middle = (previous.x + x) / 2
    return `C${middle},${previous.y} ${middle},${y} ${x},${y}`
  }).join(' ')

  if (!points.length) return null

  return (
    <span className="statistic-chart" data-distribution={distribution || undefined}>
      <svg viewBox="0 0 100 46" preserveAspectRatio="none" className="size-full" role="img"
        aria-label={`${label}: ${points.map((point) => point.label ? `${point.label} ${point.value}` : point.value).join(', ')}`}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity={distribution ? '.8' : '.33'} />
            <stop offset="1" stopColor="currentColor" stopOpacity=".06" />
          </linearGradient>
        </defs>
        {distribution ? (
          <>
            {points.map((point, index) => {
              const slot = 100 / points.length
              const width = Math.min(19, slot * .62)
              const x = index * slot + (slot - width) / 2
              const height = point.value > 0 ? Math.max(3, point.value / max * 35) : 0
              return (
                <g key={index}>
                  <rect x={x} y="6" width={width} height="35" rx="2" fill="currentColor" opacity=".12" />
                  {height > 0 && <rect x={x} y={41 - height} width={width} height={height} rx="2"
                    fill={`url(#${gradient})`} />}
                </g>
              )
            })}
            <path d="M0 41 H100" fill="none" stroke="currentColor" strokeOpacity=".35" vectorEffect="non-scaling-stroke" />
          </>
        ) : (
          <>
            <path d={`${line} L100,46 L0,46 Z`} fill={`url(#${gradient})`} />
            <path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
          </>
        )}
      </svg>
    </span>
  )
}
