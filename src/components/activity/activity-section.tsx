/**======> Reference By Comment <======
 * ===> 01 - Expandable Task Activity
 */

import type { ReactNode } from 'react'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { ChevronRight } from 'lucide-react'

//=====> Expandable Task Activity <=====//

export function ActivitySection({ children }: { children: ReactNode }) {
  return (
    <Collapsible data-axiom-control="" className="rounded-card border border-line px-3 py-2.5">
      <CollapsibleTrigger
        data-axiom-control=""
        className="group flex cursor-pointer items-center gap-1 text-[12px] font-medium text-fg"
      >
        <ChevronRight aria-hidden="true" className="size-3 rtl:rotate-180 group-data-open:rotate-90" />
        Activity
      </CollapsibleTrigger>
      <CollapsiblePanel data-axiom-control="">{children}</CollapsiblePanel>
    </Collapsible>
  )
}
