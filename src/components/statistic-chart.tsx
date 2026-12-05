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
            <stop offset="0" stopColor="currentColor" stopOpacity={distribution ? '.75' : '.33'} />
            <stop offset="1" stopColor="currentColor" stopOpacity=".06" />
          </linearGradient>
        </defs>
        {distribution ? points.map((point, index) => {
          const width = 100 / points.length
          const height = point.value / max * 34
          return <rect key={index} x={index * width + width * .14} y={44 - height} width={width * .72}
            height={height} rx="1" fill={`url(#${gradient})`} />
        }) : (
          <>
            <path d={`${line} L100,46 L0,46 Z`} fill={`url(#${gradient})`} />
            <path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
          </>
        )}
      </svg>
    </span>
  )
}
