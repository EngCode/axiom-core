/**======> Reference By Comment <======
 * ===> 01 - Task Checklist
 */

import { useState } from 'react'
import { CheckSquare, Plus, X } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import type { ChecklistItem } from '@/lib/types'
import { ActionButton, Checkbox } from '@/components/sdk-controls'

//=====> Task Checklist <=====//

export function TaskChecklist({ items, onAdd, onToggle, onRemove, maxLength }: {
  items: ChecklistItem[]
  onAdd?: (text: string) => void
  onToggle?: (id: string) => void
  onRemove?: (id: string) => void
  maxLength?: number
}) {
  const [checkText, setCheckText] = useState('')
  const done = items.filter((item) => item.done).length
  return (
    <section>
      <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
        <CheckSquare className="size-3" />
        Checklist
        <span className="ms-auto text-fg-subtle/70 normal-case tracking-normal">
          {done}/{items.length}
        </span>
      </div>
      <div className="mt-2 space-y-1">
        {items.map((item) => (
          <label key={item.id} className="group flex items-center gap-2 text-[12px] text-fg-muted">
            <Checkbox
              checked={item.done}
              disabled={!onToggle}
              onCheckedChange={() => onToggle?.(item.id)}
              className="size-3.5 accent-[var(--accent)]"
            />
            <span className={item.done ? 'line-through opacity-60' : ''}>{item.text}</span>
            {onRemove && <ActionButton
              type="button"
              aria-label={`Remove ${item.text}`}
              onClick={() => onRemove?.(item.id)}
              className="ms-auto text-fg-subtle opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
            >
              <X className="size-3" />
            </ActionButton>}
          </label>
        ))}
      </div>
      {onAdd && <div className="mt-2 flex items-center gap-1.5">
        <Input
          value={checkText}
          onChange={(event) => setCheckText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            if (!checkText.trim()) return
            onAdd(checkText)
            setCheckText('')
          }}
          maxLength={maxLength}
          aria-label="New checklist item"
          placeholder="Add a checklist item…"
          controlSize="sm" className="text-[11.5px]"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!checkText.trim()}
          onClick={() => {
            onAdd?.(checkText)
            setCheckText('')
          }}
        >
          <Plus className="size-3" />
        </Button>
      </div>}
    </section>
  )
}
