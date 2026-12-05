import { Plus, Search } from 'lucide-react'

import { IconButton, Input } from '@/components/ui'

export function WritingSearch({ kind, query, onQueryChange, onCreate }: {
  kind: 'notes' | 'documents'
  query: string
  onQueryChange: (value: string) => void
  onCreate?: () => void
}) {
  const searchLabel = `Search ${kind}`

  return (
    <div className="writing-search">
      <label className="relative min-w-0 flex-1">
        <Search aria-hidden="true" className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-subtle" />
        <Input value={query} onChange={(event) => onQueryChange(event.target.value)} aria-label={searchLabel}
          placeholder={`${searchLabel}…`} className="ps-8" />
      </label>
      {onCreate && <IconButton label={kind === 'notes' ? 'Add note to this folder' : 'Add document to this folder'} onClick={onCreate}>
        <Plus aria-hidden="true" className="size-4" />
      </IconButton>}
    </div>
  )
}
