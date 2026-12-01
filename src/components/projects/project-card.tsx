/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Shared Project Card
 */

//=====> Imports <=====//

import type { HTMLAttributes, ReactNode } from 'react'
import { FolderKanban } from 'lucide-react'
import { Link } from 'react-router-dom'

import { ProjectProgress } from '@/components/projects/project-progress'
import { Card } from '@/components/ui'
import { cn } from '@/lib/utils'

//=====> Shared Project Card <=====//

export function ProjectCard({
  title, href, subtitle, description, done, total, color, headerActions, actions, className, ...props
}: Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> & {
  title: string
  href: string
  subtitle: ReactNode
  description: string
  done: number
  total: number
  color?: string
  headerActions?: ReactNode
  actions?: ReactNode
}) {
  return (
    <Card {...props} className={cn(
      'group flex cursor-pointer flex-col p-4 transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg hover:shadow-black/20 active:translate-y-0',
      className,
    )}>
      <div className="flex items-start gap-3">
        <span
          className={cn('grid size-9 shrink-0 place-items-center rounded-lg transition-transform duration-150 group-hover:scale-105', !color && 'bg-accent-soft text-accent')}
          style={color ? { backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)`, color } : undefined}
        >
          <FolderKanban className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13.5px] font-medium text-fg">
            <Link to={href} className="outline-none transition-colors hover:text-accent focus-visible:text-accent">{title}</Link>
          </h3>
          <p className="mt-0.5 truncate text-[10.5px] text-fg-subtle">{subtitle}</p>
        </div>
        {headerActions}
      </div>
      <p className="mt-3 min-h-[2.4rem] text-[12px] leading-5 text-fg-muted">{description || 'No description yet.'}</p>
      <div className="mt-4"><ProjectProgress done={done} total={total} color={color} /></div>
      {actions && <div className="mt-3.5 flex items-center gap-1.5">{actions}</div>}
    </Card>
  )
}
