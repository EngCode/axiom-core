/**======> Reference By Comment <======
 * ===> 01 - Shared Milestone Editor
 */

import { Trash2, X } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import { Textarea } from '@/components/sdk-controls'
import { Button, Field, IconButton, Input, Modal, Select } from '@/components/ui'
import type { MilestoneStatus } from '@/lib/types'
import type { MilestoneTask } from './milestone-card'

export type MilestoneDraft = {
  id?: string
  title: string
  dueDate: string | null
  status: MilestoneStatus
  taskIds: string[]
  description?: string
}

export function MilestoneEditor<T extends MilestoneDraft>({ draft, tasks, pending, onChange, onClose, onSave, onDelete, children }: {
  draft: T
  tasks: MilestoneTask[]
  pending?: boolean
  onChange: (draft: T) => void
  onClose: () => void
  onSave: () => void
  onDelete?: () => void
  children?: ReactNode
}) {
  const title = draft.id ? 'Edit milestone' : 'New milestone'
  const linked = tasks.filter(({ id }) => draft.taskIds.includes(id))
  const available = tasks.filter(({ id }) => !draft.taskIds.includes(id))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending && draft.title.trim()) onSave()
  }

  return (
    <Modal open label={title} onClose={onClose}>
      <form className="space-y-4 p-5" onSubmit={submit}>
        <h2 className="text-base font-semibold">{title}</h2>
        <Field label="Milestone title">
          <Input aria-label="Milestone title" autoFocus maxLength={160} required value={draft.title}
            onChange={(event) => onChange({ ...draft, title: event.target.value })} />
        </Field>
        {draft.description !== undefined && (
          <Field label="Description">
            <Textarea aria-label="Milestone description" rows={3} value={draft.description}
              onChange={(event) => onChange({ ...draft, description: event.target.value })}
              className="w-full rounded-control border border-line bg-surface-2 p-2.5 text-sm text-fg" />
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Due date">
            <Input type="date" aria-label="Milestone due date" value={draft.dueDate ?? ''}
              onChange={(event) => onChange({ ...draft, dueDate: event.target.value || null })} />
          </Field>
          <Field label="Status">
            <Select aria-label="Milestone status" value={draft.status}
              onValueChange={(value) => onChange({ ...draft, status: value === 'done' ? 'done' : 'open' })}>
              <option value="open">Open</option>
              <option value="done">Complete</option>
            </Select>
          </Field>
        </div>
        {available.length > 0 && (
          <Field label="Link task">
            <Select aria-label="Link task to milestone" value="" onValueChange={(id) => {
              if (id) onChange({ ...draft, taskIds: [...draft.taskIds, id] })
            }}>
              <option value="">Choose a task</option>
              {available.map(({ id, key, title: taskTitle }) => <option key={id} value={id}>{key} · {taskTitle}</option>)}
            </Select>
          </Field>
        )}
        {linked.length > 0 && (
          <ul className="space-y-1 rounded-control border border-line bg-canvas/40 p-2">
            {linked.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-2 ps-1 text-xs">
                <span className="min-w-0 truncate"><span className="text-fg-subtle">{task.key}</span> · {task.title}</span>
                <IconButton label={`Unlink ${task.key}`} onClick={() => onChange({ ...draft, taskIds: draft.taskIds.filter((id) => id !== task.id) })}>
                  <X aria-hidden="true" className="size-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        {children}
        <div className="flex flex-wrap justify-end gap-2">
          {onDelete && <Button variant="ghost" disabled={pending} className="me-auto text-danger" onClick={onDelete}>
            <Trash2 aria-hidden="true" className="size-3.5" /> Delete
          </Button>}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={pending || !draft.title.trim()}>Save milestone</Button>
        </div>
      </form>
    </Modal>
  )
}
