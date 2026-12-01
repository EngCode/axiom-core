/**======> Reference By Comment <======
 * ===> 01 - Activity Timeline
 */

import { useState } from 'react'
import { History } from 'lucide-react'
import { Button, EmptyState } from '@/components/ui'
import type { HistoryEntry } from '@/lib/types'

const PAGE_SIZE = 15

export function ActivityTimeline({ entries, showSubject = false }: {
  entries: HistoryEntry[]
  showSubject?: boolean
}) {
  const [limit, setLimit] = useState(PAGE_SIZE)

  if (!entries.length) {
    return (
      <EmptyState
        icon={<History className="size-4" />}
        title="No activity recorded yet"
        description="New changes will appear here."
      />
    )
  }

  return (
    <div className="space-y-3">
      <ol className="divide-y divide-line">
        {entries.slice(0, limit).map((entry) => (
          <li key={entry.id} className="space-y-1 py-2.5">
            <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] text-fg-subtle">
              <time dateTime={entry.at}>{new Date(entry.at).toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}</time>
              {entry.actor ? <span>{entry.actor}</span> : null}
              {entry.source === 'local-api' ? <span>Local API</span> : null}
            </div>
            {showSubject ? <p className="text-[12px] font-medium text-fg">{entry.subject}</p> : null}
            <ul className="space-y-0.5 text-[12px] text-fg-muted">
              {entry.changes.map((change) => <li key={change}>{change}</li>)}
            </ul>
          </li>
        ))}
      </ol>
      {entries.length > limit ? (
        <Button type="button" variant="secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show older activity
        </Button>
      ) : null}
    </div>
  )
}
