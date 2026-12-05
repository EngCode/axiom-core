/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Dialog Controller
 * ===> 03 - Issue Form
 */

import { ActivitySection } from '@/components/activity/activity-section'
import { useState } from 'react'
import {
  AppWindow,
  ExternalLink,
  FolderOpen,
  ListTree,
  Paperclip,
  Plus,
  X,
} from 'lucide-react'

import { AttachmentThumb } from '@/components/issues/attachment-thumb'
import {
  deleteAttachmentFile,
  openAttachment,
  openAttachmentWith,
  pickAttachment,
  revealAttachment,
} from '@/lib/attachments'
import { STATUS_META, STATUS_ORDER } from '@/lib/meta'
import { TaskEditor, taskDialogClassName, type TaskEditorFields } from '@/components/tasks/task-editor'
import { TaskChecklist } from '@/components/tasks/task-checklist'
import { TaskTimerCard } from '@/components/tasks/time-tracker'
import { ActivityTimeline } from '@/components/activity/activity-timeline'
import { useApp } from '@/lib/store'
import type { Issue, Status } from '@/lib/types'
import { uid } from '@/lib/utils'
import { useUI } from '@/lib/ui'

import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { ActionButton } from '@/components/sdk-controls'

export function IssueDialog() {
  const { state } = useApp()
  const { issueDialog, closeIssueDialog } = useUI()
  const issue = issueDialog.issueId
    ? state.issues.find((candidate) => candidate.id === issueDialog.issueId)
    : undefined

  if (!issueDialog.open) return null

  return (
    <Modal
      open
      onClose={closeIssueDialog}
      label={issue ? `Edit ${issue.key}` : 'New issue'}
      className={taskDialogClassName}
    >
      <IssueForm
        key={issue?.id ?? `new-${issueDialog.workflowStatusId ?? issueDialog.status ?? 'todo'}-${issueDialog.projectId ?? 'none'}`}
        issue={issue}
        defaultStatus={issueDialog.status ?? 'todo'}
        defaultWorkflowStatusId={issueDialog.workflowStatusId}
        defaultProjectId={issueDialog.projectId ?? null}
        defaultDueDate={issueDialog.dueDate ?? null}
        onClose={closeIssueDialog}
      />
    </Modal>
  )
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** exponent).toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`
}

function IssueExtrasPanel({ issue }: { issue: Issue }) {
  //===> Read Extras <===//
  const {
    state,
    addChecklistItem,
    toggleChecklistItem,
    removeChecklistItem,
    addAttachment,
    removeAttachment,
    addSubtask,
    toggleIssueDone,
  } = useApp()
  const { openIssueDialog } = useUI()
  const extras = state.issueExtras[issue.id] ?? { checklist: [], attachments: [], parentId: null }
  const subtasks = state.issues.filter(
    (candidate) => state.issueExtras[candidate.id]?.parentId === issue.id,
  )
  const linkedNotes = state.notes.filter((note) => state.taskLinks[`note:${note.id}`] === issue.id)
  const linkedDocuments = state.documents.filter(
    (document) => state.taskLinks[`doc:${document.id}`] === issue.id,
  )

  //===> Local Drafts <===//
  const [subtaskText, setSubtaskText] = useState('')
  const [attachmentError, setAttachmentError] = useState<string | null>(null)

  async function runAttachmentAction(action: () => Promise<void>) {
    setAttachmentError(null)
    try {
      await action()
    } catch (error) {
      setAttachmentError(String(error))
    }
  }

  //===> Attach A File <===//
  async function attachFile() {
    const picked = await pickAttachment()
    if (!picked) return
    addAttachment(issue.id, {
      id: uid(),
      name: picked.name,
      size: picked.size,
      path: picked.path,
      createdAt: new Date().toISOString(),
    })
  }

  //===> Remove An Attachment <===//
  async function removeFile(id: string, path: string, name: string) {
    if (!window.confirm(`Remove “${name}” from this task?`)) return
    await deleteAttachmentFile(path).catch(() => {})
    removeAttachment(issue.id, id)
  }

  //===> Render Panel <===//
  return (
    <div className="space-y-4 border-t border-line pt-4">
      <TaskChecklist items={extras.checklist}
        onAdd={(text) => addChecklistItem(issue.id, text)}
        onToggle={(id) => toggleChecklistItem(issue.id, id)}
        onRemove={(id) => removeChecklistItem(issue.id, id)} />

      {/*====> Subtasks <====*/}
      <section>
        <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
          <ListTree className="size-3" />
          Subtasks
          <span className="ms-auto text-fg-subtle/70 normal-case tracking-normal">
            {subtasks.filter((task) => task.status === 'done').length}/{subtasks.length}
          </span>
        </div>
        <div className="mt-2 space-y-1">
          {subtasks.map((task) => (
            <div key={task.id} className="group flex items-center gap-2 text-[11.5px]">
              <ActionButton
                type="button"
                aria-label={task.status === 'done' ? 'Reopen subtask' : 'Complete subtask'}
                onClick={() => toggleIssueDone(task.id)}
                className="grid size-4 place-items-center rounded border border-line text-[9px] text-fg-subtle"
              >
                {task.status === 'done' ? '✓' : ''}
              </ActionButton>
              <ActionButton
                type="button"
                onClick={() => openIssueDialog({ issueId: task.id })}
                className="min-w-0 flex-1 truncate text-start text-fg-muted hover:text-fg"
              >
                {task.key} · {task.title}
              </ActionButton>
              <ExternalLink className="size-3 text-fg-subtle" />
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <Input
            value={subtaskText}
            onChange={(event) => setSubtaskText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              if (!subtaskText.trim()) return
              addSubtask(issue.id, subtaskText)
              setSubtaskText('')
            }}
            placeholder="Add a subtask…"
            controlSize="sm" className="text-[11.5px]"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!subtaskText.trim()}
            onClick={() => {
              addSubtask(issue.id, subtaskText)
              setSubtaskText('')
            }}
          >
            <Plus className="size-3" />
          </Button>
        </div>
      </section>

      {/*====> Attachments <====*/}
      <section>
        <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
          <Paperclip className="size-3" />
          Attachments
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ms-auto px-1.5 text-[10px] tracking-normal normal-case"
            onClick={() => void attachFile()}
          >
            <Plus className="size-3" />
            Attach
          </Button>
        </div>
        <div className="mt-2 space-y-1.5">
          {attachmentError && <p role="alert" className="text-xs text-danger">{attachmentError}</p>}
          {extras.attachments.length === 0 ? (
            <p className="text-[10.5px] text-fg-subtle">No files attached.</p>
          ) : (
            extras.attachments.map((file) => (
              <div
                key={file.id}
                className="group flex items-center gap-2.5 rounded-control border border-line/70 bg-surface-2/40 p-1.5 text-[11px]"
              >
                <ActionButton
                  type="button"
                  onClick={() => void runAttachmentAction(() => openAttachment(file.path))}
                  aria-label={`Open ${file.name}`}
                  title={`Open ${file.name}`}
                  className="shrink-0 rounded-control transition-opacity hover:opacity-80"
                >
                  <AttachmentThumb name={file.name} path={file.path} />
                </ActionButton>
                <ActionButton
                  type="button"
                  onClick={() => void runAttachmentAction(() => openAttachment(file.path))}
                  className="min-w-0 flex-1 truncate text-start text-fg-muted hover:text-fg"
                  title={file.name}
                >
                  {file.name}
                </ActionButton>
                <span className="shrink-0 text-[10px] text-fg-subtle">{formatBytes(file.size)}</span>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                  <ActionButton
                    type="button"
                    aria-label={`Open ${file.name} with another app`}
                    title="Open with…"
                    onClick={() => void runAttachmentAction(() => openAttachmentWith(file.path))}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
                  >
                    <AppWindow className="size-3" />
                  </ActionButton>
                  <ActionButton
                    type="button"
                    aria-label={`Show ${file.name} in its folder`}
                    title="Show in folder"
                    onClick={() => void runAttachmentAction(() => revealAttachment(file.path))}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg"
                  >
                    <FolderOpen className="size-3" />
                  </ActionButton>
                  <ActionButton
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    title="Remove attachment"
                    onClick={() => void removeFile(file.id, file.path, file.name)}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <X className="size-3" />
                  </ActionButton>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/*====> Linked Notes & Documents <====*/}
      {linkedNotes.length + linkedDocuments.length > 0 ? (
        <section>
          <div className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
            Linked
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {linkedNotes.map((note) => (
              <span key={note.id} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-muted">
                Note · {note.title}
              </span>
            ))}
            {linkedDocuments.map((document) => (
              <span key={document.id} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-muted">
                Doc · {document.title}
              </span>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
function IssueForm({
  issue,
  defaultStatus,
  defaultWorkflowStatusId,
  defaultProjectId,
  defaultDueDate,
  onClose,
}: {
  issue?: Issue
  defaultStatus: Status
  defaultWorkflowStatusId?: string
  defaultProjectId: string | null
  defaultDueDate: string | null
  onClose: () => void
}) {
  const { state, addIssue, updateIssue, updateIssueExtras, deleteIssue } = useApp()
  const workflowStatuses = state.workflowStatuses ?? []
  const savedWorkflow = issue && workflowStatuses.find((definition) =>
    definition.id === state.issueExtras[issue.id]?.workflowStatusId && definition.role === issue.status
  )
  const initialWorkflow = workflowStatuses.find((definition) =>
    definition.id === defaultWorkflowStatusId && definition.role === defaultStatus
  )
  const [fields, setFields] = useState<TaskEditorFields>({
    title: issue?.title ?? '',
    description: issue?.description ?? '',
    statusId: issue ? savedWorkflow?.id ?? issue.status : initialWorkflow?.id ?? defaultStatus,
    priority: issue?.priority ?? 'none',
    projectId: issue?.projectId ?? defaultProjectId ?? '',
    dueDate: issue ? issue.dueDate : defaultDueDate,
    recurrence: issue?.recurrence ?? 'none',
  })

  function handleSubmit() {
    const workflowStatus = workflowStatuses.find(({ id }) => id === fields.statusId)
    const payload = {
      title: fields.title.trim(),
      description: fields.description.trim(),
      status: workflowStatus?.role ?? fields.statusId as Status,
      priority: fields.priority,
      projectId: fields.projectId || null,
      dueDate: fields.dueDate,
      recurrence: fields.recurrence,
    }
    if (issue) {
      updateIssue(issue.id, payload, workflowStatus?.id ?? null)
      updateIssueExtras(issue.id, { blockedBy: fields.blockedBy ? [fields.blockedBy] : [] })
    } else {
      const id = addIssue(payload, workflowStatus?.id)
      if (fields.blockedBy) updateIssueExtras(id, { blockedBy: [fields.blockedBy] })
    }
    onClose()
  }

  function handleDelete() {
    if (!issue) return
    if (window.confirm(`Delete ${issue.key} · ${issue.title}? This cannot be undone.`)) {
      deleteIssue(issue.id)
      onClose()
    }
  }

  return (
    <TaskEditor
      fields={fields}
      onChange={(patch) => setFields((current) => ({ ...current, ...patch }))}
      statuses={[
        ...STATUS_ORDER.map((role) => ({ id: role, role, label: STATUS_META[role].label })),
        ...workflowStatuses,
      ]}
      projects={state.projects}
      allowUnassignedProject
      titleLabel="Issue title"
      submitLabel={issue ? 'Save changes' : 'Create issue'}
      onSubmit={handleSubmit}
      onDelete={issue ? handleDelete : undefined}
      additionalFields={
        <>
          <Field label="Blocked by">
            <Select aria-label="Blocked by" value={fields.blockedBy ?? ''}
              onValueChange={(selectedValue) => setFields((current) => ({ ...current, blockedBy: selectedValue || undefined }))}>
              <option value="">None</option>
              {state.issues.filter((candidate) => candidate.id !== issue?.id).map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.key ? `${candidate.key} · ` : ''}{candidate.title}
                </option>
              ))}
            </Select>
          </Field>
          {issue && <TaskTimerCard taskId={issue.id} projectId={issue.projectId} />}
        </>
      }
      onCancel={onClose}
    >
        {issue ? (
          <>
            <IssueExtrasPanel issue={issue} />
            <ActivitySection>
              <ActivityTimeline
                key={issue.id}
                entries={state.history.filter((entry) => entry.taskId === issue.id)}
              />
            </ActivitySection>
          </>
        ) : null}

        {issue ? (
          <p className="text-[10.5px] text-fg-subtle">
            {issue.key} · created {new Date(issue.createdAt).toLocaleDateString()} · updated{' '}
            {new Date(issue.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        ) : null}
    </TaskEditor>
  )
}
