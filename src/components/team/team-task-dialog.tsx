/**======> Reference By Comment <======
 * ===> 01 - Team Task Dialog
 */

import { PriorityIcon, PriorityPicker, StatusPicker } from '@/components/issues/issue-bits'
import { TaskTitleInput } from '@/components/tasks/task-row-controls'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import type { Task, TeamData } from '@/lib/team/team-api'
import { TEAM_STATUS_ORDER } from '@/lib/team/team-workflow'
import { PRIORITY_META, STATUS_META } from '@/lib/meta'
import { RichContent, RichTextEditor, sanitizeSharedRichText } from '@/lib/rich-text'
import type { TeamTaskDraft } from '@/lib/team/use-team-workspace'

//=====> Team Task Dialog <=====//

interface TeamTaskDialogProps {
  data: TeamData
  hasProject: boolean
  canWrite: boolean
  taskDraft: TeamTaskDraft
  setTaskDraft: (draft: TeamTaskDraft) => void
  pending: boolean
  error: string
  onSave: (draft: TeamTaskDraft) => Promise<boolean>
  onReload: (task: Task) => void
  onClose: () => void
}

export function TeamTaskDialog({
  data: { projects, people, tasks }, hasProject, canWrite, taskDraft, setTaskDraft, pending, error, onSave, onReload, onClose,
}: TeamTaskDialogProps) {
  if (!canWrite) return (
    <Modal open label="Shared task" onClose={onClose}>
      <div className="space-y-3 p-5">
        <h2 className="text-base font-semibold">{taskDraft.title}</h2>
        <div className="flex flex-wrap gap-3 text-xs text-fg-muted">
          <span>{STATUS_META[taskDraft.status].label}</span>
          <span className="inline-flex items-center gap-1"><PriorityIcon priority={taskDraft.priority} />{PRIORITY_META[taskDraft.priority].label}</span>
          {taskDraft.dueDate && <span>Due {taskDraft.dueDate}</span>}
          <span>{people.find(({ id }) => id === taskDraft.assigneeId)?.name ?? 'Unassigned'}</span>
        </div>
        {taskDraft.description && <RichContent content={taskDraft.description} />}
        <Button size="sm" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  )

  return (
    <Modal open label={taskDraft.id ? 'Edit shared task' : 'New shared task'} onClose={onClose}>
      <form className="space-y-4 p-5" onSubmit={async (event) => {
        event.preventDefault()
        if (await onSave({ ...taskDraft, description: sanitizeSharedRichText(taskDraft.description) })) onClose()
      }}>
        <h2 className="text-base font-semibold">{taskDraft.id ? 'Edit shared task' : 'New shared task'}</h2>
        {!taskDraft.id && !hasProject && <Field label="Project">
          <Select aria-label="Task project" value={taskDraft.projectId} onChange={(event) => setTaskDraft({ ...taskDraft, projectId: event.target.value })}>
            {projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </Select>
        </Field>}
        <Field label="Task title"><TaskTitleInput autoFocus aria-label="Task title" maxLength={160} required value={taskDraft.title} onChange={(event) => setTaskDraft({ ...taskDraft, title: event.target.value })} /></Field>
        <Field label="Description">
          <RichTextEditor shared key={taskDraft.revision} value={taskDraft.description} placeholder="Task description"
            minHeight={84} onChange={(description) => setTaskDraft({ ...taskDraft, description })} />
        </Field>
        <Field label="Priority">
          <PriorityPicker value={taskDraft.priority} onChange={(priority) => setTaskDraft({ ...taskDraft, priority })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Due date">
            <Input type="date" aria-label="Due date" value={taskDraft.dueDate ?? ''}
              onChange={(event) => setTaskDraft({ ...taskDraft, dueDate: event.target.value || null })} />
          </Field>
          <Field label="Status">
            <StatusPicker value={taskDraft.status} statuses={TEAM_STATUS_ORDER}
              onChange={(status) => { if (status !== 'backlog') setTaskDraft({ ...taskDraft, status }) }} />
          </Field>
          <Field label="Assignee"><Select aria-label="Task assignee" value={taskDraft.assigneeId ?? ''} onChange={(event) => setTaskDraft({ ...taskDraft, assigneeId: event.target.value || null })}>
            <option value="">Unassigned</option>
            {people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select></Field>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {error && taskDraft.id && (
            <Button size="sm" variant="secondary" onClick={() => {
              const latest = tasks.find((task) => task.id === taskDraft.id)
              if (latest) onReload(latest)
            }}>Reload saved task</Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" variant="primary" disabled={pending || !taskDraft.projectId || !taskDraft.title.trim()}>Save task</Button>
        </div>
      </form>
    </Modal>
  )
}
