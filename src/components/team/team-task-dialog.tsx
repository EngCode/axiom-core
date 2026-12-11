/**======> Reference By Comment <======
 * ===> 01 - Team Task Dialog
 * ===> 02 - Blocking Task Links
 */

import { ActivitySection } from '@/components/activity/activity-section'
import { PriorityIcon } from '@/components/issues/issue-bits'
import { TaskChecklist } from '@/components/tasks/task-checklist'
import { TeamTaskDetailsPanel } from './team-task-details'
import { TaskEditor, taskDialogClassName } from '@/components/tasks/task-editor'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { TeamActivityPanel } from './team-activity'
import { useState } from 'react'
import type { Session, Task, TeamData } from '@/lib/team/team-api'
import { teamColumnId, teamColumns } from '@/lib/team/team-workflow'
import { PRIORITY_META, STATUS_META } from '@/lib/meta'
import { RichContent, sanitizeSharedRichText } from '@/lib/rich-text'
import { uid } from '@/lib/utils'
import type { TeamTaskDraft } from '@/lib/team/use-team-workspace'

//=====> Team Task Dialog <=====//

interface TeamTaskDialogProps {
  data: TeamData
  session: Session
  workspaceId: string
  hasProject: boolean
  canWrite: boolean
  taskDraft: TeamTaskDraft
  setTaskDraft: (draft: TeamTaskDraft) => void
  pending: boolean
  error: string
  onSave: (draft: TeamTaskDraft) => Promise<boolean>
  onDelete: (draft: TeamTaskDraft) => Promise<boolean>
  onReload: (id: string) => Promise<void>
  onOpenTask: (task: Task) => void
  onClose: () => void
}

function TaskLabelsField({ labels, onChange }: { labels: string[]; onChange: (labels: string[]) => void }) {
  const [draft, setDraft] = useState('')

  function add() {
    const value = draft.trim()
    setDraft('')
    if (!value || labels.includes(value)) return
    onChange([...labels, value])
  }

  return (
    <Field label="Labels">
      {labels.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {labels.map((label) => (
            <span key={label} className="inline-flex items-center gap-1 rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-muted">
              {label}
              <button type="button" aria-label={`Remove ${label}`} onClick={() => onChange(labels.filter((item) => item !== label))}
                className="text-fg-subtle transition-colors hover:text-danger">×</button>
            </span>
          ))}
        </div>
      )}
      <Input controlSize="sm" className="text-[11.5px]" value={draft} onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); add() } }}
        placeholder="Add a label…" aria-label="Add label" />
    </Field>
  )
}

export function TeamTaskDialog({
  data, session, workspaceId, hasProject, canWrite, taskDraft, setTaskDraft, pending, error, onSave, onDelete, onReload, onOpenTask, onClose,
}: TeamTaskDialogProps) {
  const { projects, people, tasks } = data
  const { blockedBy, ...editorFields } = taskDraft
  const checklist = taskDraft.checklist ?? []
  const subtasks = taskDraft.id ? tasks.filter(({ parentId }) => parentId === taskDraft.id) : []
  const parents = tasks.filter((task) => task.projectId === taskDraft.projectId && task.id !== taskDraft.id)
  const blockingTasks = parents.filter(({ id }) => blockedBy?.includes(id))
  const blockers = <BlockingTasks tasks={blockingTasks} options={parents} onOpen={onOpenTask}
    onChange={canWrite ? (blockedBy) => setTaskDraft({ ...taskDraft, blockedBy }) : undefined} />
  const sharedDetails = taskDraft.id && <TeamTaskDetailsPanel key={taskDraft.id} session={session} workspaceId={workspaceId}
    taskId={taskDraft.id} canWrite={canWrite} onNavigate={onClose} />
  const children = subtasks.length > 0 && (
    <section className="space-y-1">
      <h3 className="text-xs font-medium">Subtasks</h3>
      {subtasks.map((task) => (
        <Button key={task.id} size="sm" variant="ghost" onClick={() => onOpenTask(task)}>
          {task.key} · {task.title}
        </Button>
      ))}
    </section>
  )
  const activity = taskDraft.id && (
    <ActivitySection>
      <TeamActivityPanel session={session} workspaceId={workspaceId} kind="tasks" id={taskDraft.id} />
    </ActivitySection>
  )
  const statuses = teamColumns(data)
  const currentStatus = statuses.find((status) => status.id === teamColumnId(taskDraft))
  if (!canWrite) return (
    <Modal open label="Shared task" onClose={onClose}>
      <div className="space-y-3 p-5">
        {taskDraft.key && <p className="text-xs text-fg-subtle">{taskDraft.key}</p>}
        <h2 className="text-base font-semibold">{taskDraft.title}</h2>
        <div className="flex flex-wrap gap-3 text-xs text-fg-muted">
          <span>{currentStatus?.label ?? STATUS_META[taskDraft.status].label}</span>
          <span className="inline-flex items-center gap-1"><PriorityIcon priority={taskDraft.priority} />{PRIORITY_META[taskDraft.priority].label}</span>
          {taskDraft.dueDate && <span>Due {taskDraft.dueDate}</span>}
          <span>{people.find(({ id }) => id === taskDraft.assigneeId)?.name ?? 'Unassigned'}</span>
        </div>
        {taskDraft.description && <RichContent content={taskDraft.description} />}
        {checklist.length > 0 && <TaskChecklist items={checklist} />}
        {children}
        {blockers}
        {sharedDetails}
        {activity}
        <Button size="sm" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  )

  return (
    <Modal open label={taskDraft.id ? 'Edit shared task' : 'New shared task'} onClose={onClose} className={taskDialogClassName}>
      <TaskEditor
        fields={{ ...editorFields, statusId: currentStatus?.id ?? taskDraft.status }}
        onChange={({ statusId, projectId, ...patch }) => {
          const nextStatus = statuses.find(({ id }) => id === statusId)
          const nextProject = projectId ?? taskDraft.projectId
          setTaskDraft({
            ...taskDraft, ...patch, projectId: nextProject,
            parentId: nextProject === taskDraft.projectId ? taskDraft.parentId : null,
            blockedBy: nextProject === taskDraft.projectId ? blockedBy : [],
            status: nextStatus?.role ?? taskDraft.status,
            workflowStatusId: nextStatus ? (nextStatus.id === nextStatus.role ? null : nextStatus.id) : taskDraft.workflowStatusId,
          })
        }}
        statuses={statuses}
        projects={taskDraft.id || !hasProject ? projects : undefined}
        titleLabel="Task title"
        titleMaxLength={160}
        sharedDescription
        editorRevision={taskDraft.revision}
        identity={taskDraft.key && <p className="mb-1 text-xs text-fg-subtle">{taskDraft.key}</p>}
        error={error}
        pending={pending}
        submitLabel="Save task"
        onSubmit={async () => {
          if (await onSave({ ...taskDraft, description: sanitizeSharedRichText(taskDraft.description) })) onClose()
        }}
        onCancel={onClose}
        onDelete={taskDraft.id ? async () => {
          if (window.confirm(`Delete ${taskDraft.key ?? taskDraft.title}? This cannot be undone.`) && await onDelete(taskDraft)) onClose()
        } : undefined}
        onReload={error && taskDraft.id ? () => { if (taskDraft.id) void onReload(taskDraft.id) } : undefined}
        additionalFields={<>
          <Field label="Assignee">
            <Select aria-label="Task assignee" value={taskDraft.assigneeId ?? ''}
              onValueChange={(selectedValue) => setTaskDraft({ ...taskDraft, assigneeId: selectedValue || null })}>
              <option value="">Unassigned</option>
              {people.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </Field>
          <Field label="Parent task">
            <Select aria-label="Parent task" value={taskDraft.parentId ?? ''}
              onValueChange={(selectedValue) => setTaskDraft({ ...taskDraft, parentId: selectedValue || null })}>
              <option value="">No parent</option>
              {parents.map((task) => <option key={task.id} value={task.id}>{task.key} · {task.title}</option>)}
            </Select>
          </Field>
          <TaskLabelsField labels={taskDraft.labels ?? []} onChange={(labels) => setTaskDraft({ ...taskDraft, labels })} />
          {blockers}
        </>}
      >
        {children}
        <TaskChecklist key={taskDraft.revision} items={checklist} maxLength={300}
          onAdd={checklist.length < 100 ? (text) => setTaskDraft({
            ...taskDraft, checklist: [...checklist, { id: uid(), text: text.trim(), done: false }],
          }) : undefined}
          onToggle={(id) => setTaskDraft({
            ...taskDraft, checklist: checklist.map((item) => item.id === id ? { ...item, done: !item.done } : item),
          })}
          onRemove={(id) => setTaskDraft({ ...taskDraft, checklist: checklist.filter((item) => item.id !== id) })} />
        {sharedDetails}
        {activity}
      </TaskEditor>
    </Modal>
  )
}

//=====> Blocking Task Links <=====//

function BlockingTasks({ tasks, options, onOpen, onChange }: {
  tasks: Task[]
  options: Task[]
  onOpen: (task: Task) => void
  onChange?: (ids: string[]) => void
}) {
  if (!onChange && !tasks.length) return null
  const remaining = options.filter((option) => !tasks.some(({ id }) => id === option.id))
  return (
    <Field label="Blocked by">
      {tasks.length > 0 && <ul className="mb-1.5 space-y-1">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-2">
            <button type="button" onClick={() => onOpen(task)} className="min-w-0 truncate text-start text-xs text-fg hover:text-accent">
              {task.key} · {task.title}
            </button>
            {task.status === 'done' && <span className="text-[10px] text-fg-muted">Done</span>}
            {onChange && <button type="button" aria-label={`Remove blocker ${task.key}`} className="ms-auto px-1 text-fg-muted hover:text-danger"
              onClick={() => onChange(tasks.filter(({ id }) => id !== task.id).map(({ id }) => id))}>×</button>}
          </li>
        ))}
      </ul>}
      {onChange && <Select aria-label="Add blocking task" value="" disabled={tasks.length >= 10 || !remaining.length}
        onValueChange={(id) => { if (id) onChange([...tasks.map((task) => task.id), id]) }}>
        <option value="">{tasks.length >= 10 ? 'Limit of 10 blockers reached' : 'Add blocking task…'}</option>
        {remaining.map((task) => <option key={task.id} value={task.id}>{task.key} · {task.title}</option>)}
      </Select>}
    </Field>
  )
}
