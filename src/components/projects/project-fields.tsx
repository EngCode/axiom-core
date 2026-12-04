/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Project Fields
 */

//=====> Imports <=====//

import { Field, Input } from '@/components/ui'
import { RichTextEditor } from '@/lib/rich-text'
import { Textarea } from '@/components/sdk-controls'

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
