/**======> Reference By Comment <======
 * ===> 01 - Project Section Navigation
 */

import { Link, type To } from 'react-router-dom'

//=====> Project Section Navigation <=====//

export function ProjectSectionNav({ sections, current, href }: {
  sections: readonly { id: string; label: string }[]
  current: string
  href: (id: string) => To
}) {
  return (
    <nav aria-label="Project sections" className="flex flex-wrap items-center gap-1 border-b border-line pb-2">
      {sections.map(({ id, label }) => (
        <Link key={id} to={href(id)} aria-current={current === id ? 'page' : undefined}
          className="selection-tab px-2.5 py-1.5 text-[12px] font-medium">
          {label}
        </Link>
      ))}
    </nav>
  )
}
