/**======> Reference By Comment <======
 * ===> 01 - Task Editor Fields and Actions
 */

import type { ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { PriorityPicker, StatusPicker } from '@/components/issues/issue-bits'
import { TaskTitleInput } from './task-row-controls'
import { Button, Field, Input, Select } from '@/components/ui'
import { RichTextEditor } from '@/lib/rich-text'
import type { Priority, WorkflowStatus } from '@/lib/types'

//=====> Task Editor Fields and Actions <=====//

export type TaskEditorFields = {
  title: string
  description: string
  statusId: string
  priority: Priority
  projectId: string
  dueDate: string | null
  recurrence?: 'none' | 'daily' | 'weekly' | 'monthly'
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
  const hasCustomStatuses = statuses.some(({ id, role }) => id !== role)
  const canSubmit = !pending && !!fields.title.trim() && (allowUnassignedProject || !!fields.projectId)

  return (
    <form onSubmit={(event) => {
      event.preventDefault()
      if (canSubmit) onSubmit()
    }} onKeyDown={(event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault()
        event.currentTarget.requestSubmit()
      }
    }}>
      <div className="px-5 pt-5 pb-4">
        {identity}
        <TaskTitleInput autoFocus value={fields.title} maxLength={titleMaxLength} placeholder={titleLabel}
          aria-label={titleLabel} onChange={(event) => onChange({ title: event.target.value })} />
        <RichTextEditor key={editorRevision} shared={sharedDescription} value={fields.description}
          onChange={(description) => onChange({ description })} placeholder="Add a description…"
          className="mt-2.5" minHeight={80} />
      </div>
      <div className="space-y-3.5 border-t border-line px-5 py-4">
        <Field label="Status">
          {hasCustomStatuses ? (
            <Select aria-label="Status" value={status?.id ?? ''} onValueChange={(selectedValue) => onChange({ statusId: selectedValue })}>
              {statuses.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </Select>
          ) : (
            <StatusPicker value={status?.role ?? 'todo'} statuses={statuses.map(({ role }) => role)}
              onChange={(statusId) => onChange({ statusId })} />
          )}
        </Field>
        <Field label="Priority">
          <PriorityPicker value={fields.priority} onChange={(priority) => onChange({ priority })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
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
        </div>
        {children}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-4 py-3">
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
