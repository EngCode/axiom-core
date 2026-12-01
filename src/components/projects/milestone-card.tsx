/**======> Reference By Comment <======
 * ===> 01 - Milestone Card
 */

import type { ReactNode } from 'react'
import { Card, Progress } from '@/components/ui'

//=====> Milestone Card <=====//

export function MilestoneCard({ title, completed, total, statusControl, actions, details, children }: {
  title: ReactNode
  completed: number
  total: number
  statusControl?: ReactNode
  actions?: ReactNode
  details?: ReactNode
  children?: ReactNode
}) {
  const percent = total ? Math.round(completed / total * 100) : 0
  return (
    <Card className="p-4">
      <div className="flex items-start gap-2.5">
        {statusControl}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start gap-2">
            <div className="min-w-0 flex-1 text-[13.5px] font-medium">{title}</div>
            {actions}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-fg-subtle">
            {details}
            <span>{completed}/{total} tasks · {percent}%</span>
          </div>
          <Progress value={percent} />
          {children}
        </div>
      </div>
    </Card>
  )
}
