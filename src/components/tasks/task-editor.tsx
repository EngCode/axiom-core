/**======> Reference By Comment <======
 * ===> 01 - Task Editor Fields and Actions
 */

import type { ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { TaskTitleInput } from './task-row-controls'
import { Button, Field, Input, Select } from '@/components/ui'
import { RichTextEditor } from '@/lib/rich-text'
import type { Priority, WorkflowStatus } from '@/lib/types'
import { PRIORITY_META, PRIORITY_ORDER } from '@/lib/meta'

//=====> Task Editor Fields and Actions <=====//

/**
 * Fills the desktop modal so the editor and the property column scroll
 * independently while the actions stay pinned to the bottom.
 */
export const taskDialogClassName =
  'h-[min(82dvh,800px)] max-h-[82dvh] max-w-[840px] overflow-hidden sm:max-h-[82dvh]'

export type TaskEditorFields = {
  title: string
  description: string
  statusId: string
  priority: Priority
  projectId: string
  dueDate: string | null
  recurrence?: 'none' | 'daily' | 'weekly' | 'monthly'
  blockedBy?: string
}

interface TaskEditorProps {
  fields: TaskEditorFields
  onChange: (patch: Partial<TaskEditorFields>) => void
  statuses: WorkflowStatus[]
  projects?: { id: string; name: string }[]
  allowUnassignedProject?: boolean
  titleLabel: string
  titleMaxLength?: number
  sharedDescription?: boolean
  editorRevision?: number
  identity?: ReactNode
  additionalFields?: ReactNode
  children?: ReactNode
  error?: string
  pending?: boolean
  submitLabel: string
  onSubmit: () => void
  onCancel: () => void
  onReload?: () => void
  onDelete?: () => void
}

export function TaskEditor({
  fields, onChange, statuses, projects, allowUnassignedProject, titleLabel, titleMaxLength,
  sharedDescription, editorRevision, identity, additionalFields, children, error, pending, submitLabel,
  onSubmit, onCancel, onReload, onDelete,
}: TaskEditorProps) {
  const status = statuses.find(({ id }) => id === fields.statusId) ?? statuses.find(({ role }) => role === 'todo')
  const canSubmit = !pending && !!fields.title.trim() && (allowUnassignedProject || !!fields.projectId)

  return (
    <form
      className="flex h-full min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit()
      }}
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.requestSubmit()
        }
      }}
    >
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px]">
        {/*====> Editor <====*/}
        <div className="min-w-0 space-y-3.5 overflow-y-auto px-5 py-5">
          {identity}
          <TaskTitleInput autoFocus value={fields.title} maxLength={titleMaxLength} placeholder={titleLabel}
            aria-label={titleLabel} onChange={(event) => onChange({ title: event.target.value })} />
          <RichTextEditor key={editorRevision} shared={sharedDescription} value={fields.description}
            onChange={(description) => onChange({ description })} placeholder="Add a description…"
            className="mt-1" minHeight={220} />
          {children}
        </div>

        {/*====> Details <====*/}
        <aside className="flex min-h-0 flex-col border-t border-line bg-surface-2/30 md:border-s md:border-t-0">
          <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface-2/50 px-5 py-3">
            <p className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">Details</p>
          </div>
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Status">
                <Select aria-label="Status" value={status?.id ?? ''} onValueChange={(selectedValue) => onChange({ statusId: selectedValue })}>
                  {statuses.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </Select>
              </Field>
              <Field label="Priority">
                <Select aria-label="Priority" value={fields.priority} onValueChange={(selectedValue) => onChange({ priority: selectedValue as Priority })}>
                  {PRIORITY_ORDER.map((priority) => <option key={priority} value={priority}>{PRIORITY_META[priority].label}</option>)}
                </Select>
              </Field>
            </div>
            {projects && <Field label="Project">
              <Select aria-label="Task project" value={fields.projectId} onValueChange={(selectedValue) => onChange({ projectId: selectedValue })}>
                {allowUnassignedProject && <option value="">No project</option>}
                {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </Select>
            </Field>}
            <Field label="Due date">
              <Input type="date" aria-label="Due date" value={fields.dueDate ?? ''}
                onChange={(event) => onChange({ dueDate: event.target.value || null })} />
            </Field>
            <Field label="Repeat">
              <Select aria-label="Repeat" value={fields.recurrence ?? 'none'}
                onValueChange={(selectedValue) => onChange({ recurrence: selectedValue as TaskEditorFields['recurrence'] })}>
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </Field>
            {additionalFields}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </div>
        </aside>
      </div>

      {/*====> Actions <====*/}
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-4 py-3">
        {onDelete && <Button size="sm" variant="ghost" className="me-auto text-danger hover:bg-danger/10 hover:text-danger"
          disabled={pending} onClick={onDelete}>
          <Trash2 className="size-3.5" />
          Delete
        </Button>}
        {onReload && <Button size="sm" variant="secondary" disabled={pending} onClick={onReload}>Reload saved task</Button>}
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button size="sm" type="submit" variant="primary" disabled={!canSubmit}>{submitLabel}</Button>
      </div>
    </form>
  )
}
