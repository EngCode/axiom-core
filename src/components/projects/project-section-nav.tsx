/**======> Reference By Comment <======
 * ===> 01 - Project Section Navigation
 */

import { Link, type To } from 'react-router-dom'
import { cn } from '@/lib/utils'

//=====> Project Section Navigation <=====//

export function ProjectSectionNav({ sections, current, href }: {
  sections: readonly { id: string; label: string }[]
  current: string
  href: (id: string) => To
}) {
  return (
    <nav aria-label="Project sections" className="flex flex-wrap items-center gap-1 border-b border-line pb-px">
      {sections.map(({ id, label }) => (
        <Link key={id} to={href(id)} aria-current={current === id ? 'page' : undefined}
          className={cn('relative -mb-px rounded-t-control border-b-2 px-2.5 py-2 text-[12px] transition-colors',
            current === id ? 'border-accent text-fg' : 'border-transparent text-fg-subtle hover:text-fg')}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
