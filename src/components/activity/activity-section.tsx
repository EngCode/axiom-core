/**======> Reference By Comment <======
 * ===> 01 - Expandable Task Activity
 */

import { useState, type ReactNode } from 'react'

//=====> Expandable Task Activity <=====//

export function ActivitySection({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="rounded-card border border-line px-3 py-2.5"
      onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-[12px] font-medium text-fg">Activity</summary>
      {open && children}
    </details>
  )
}
