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
      'group flex cursor-pointer flex-col transition-colors focus-within:border-line-strong hover:border-line-strong',
      className,
    )}>
      <div className="flex items-start gap-3 px-4 pt-4">
        <span
          aria-hidden="true"
          className={cn('grid size-9 shrink-0 place-items-center rounded-control', !color && 'bg-accent-soft text-accent')}
          style={color ? { backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)`, color } : undefined}
        >
          <FolderKanban className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-fg">
            <Link to={href} className="block truncate rounded-control transition-colors hover:text-accent hover:underline" title={title}>{title}</Link>
          </h3>
          <p className="mt-0.5 truncate text-[11.5px] text-fg-muted">{subtitle}</p>
        </div>
        {headerActions}
      </div>
      {description && <p className="mt-3 wrap-anywhere px-4 text-[13px] leading-5 text-fg-muted">{description}</p>}
      <div className="mt-auto px-4 pt-4 pb-3"><ProjectProgress done={done} total={total} color={color} /></div>
      {actions && <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-2.5">{actions}</div>}
    </Card>
  )
}
