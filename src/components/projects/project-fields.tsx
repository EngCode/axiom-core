/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Project Fields
 */

//=====> Imports <=====//

import { Field, Input } from '@/components/ui'
import { RichTextEditor } from '@/lib/rich-text'
import { ActionButton, Textarea } from '@/components/sdk-controls'
import { PROJECT_COLORS, PROJECT_COLOR_ORDER } from '@/lib/meta'
import type { ProjectColor } from '@/lib/types'
import { cn } from '@/lib/utils'

//=====> Project Fields <=====//

export function ProjectFields({ name, description, onNameChange, onDescriptionChange, plainBrief = false }: {
  name: string
  description: string
  onNameChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  plainBrief?: boolean
}) {
  return (
    <>
      <Field label="Name">
        <Input autoFocus aria-label="Project name" value={name} maxLength={plainBrief ? 100 : undefined}
          onChange={(event) => onNameChange(event.target.value)} placeholder="Website revamp" />
      </Field>
      <Field label={plainBrief ? 'Brief' : 'Description'}>
        {plainBrief ? (
          <Textarea aria-label="Project brief" rows={3} maxLength={500} value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            className="w-full rounded-control border border-line bg-surface-2 p-2.5 text-sm outline-none focus:border-accent" />
        ) : (
          <RichTextEditor value={description} onChange={onDescriptionChange} placeholder="What does done look like?" minHeight={84} />
        )}
      </Field>
    </>
  )
}

export function ProjectColorField({ color, onChange }: { color: ProjectColor; onChange: (color: ProjectColor) => void }) {
  return (
    <Field label="Colour">
      <div className="flex h-9 items-center gap-2">
        {PROJECT_COLOR_ORDER.map((option) => (
          <ActionButton key={option} type="button" aria-label={PROJECT_COLORS[option].label} aria-pressed={color === option}
            onClick={() => onChange(option)} style={{ backgroundColor: PROJECT_COLORS[option].hex }}
            className={cn('size-5 rounded-full transition-transform hover:scale-110',
              color === option && 'ring-2 ring-fg/40 ring-offset-2 ring-offset-surface')} />
        ))}
      </div>
    </Field>
  )
}
