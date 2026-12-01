import { Progress } from '@/components/ui'

export function ProjectProgress({ done, total, color }: { done: number; total: number; color?: string }) {
  const percent = total ? Math.round((done / total) * 100) : 0
  return (
    <>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-fg-subtle">
        <span>{done} of {total} tasks done</span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <Progress value={percent} color={color} />
    </>
  )
}
