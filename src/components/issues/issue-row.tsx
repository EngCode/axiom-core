/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Issue Row
 */

//=====> Imports <=====//

import { useState } from 'react'
import { CheckSquare, GripVertical, ListTree, MoreHorizontal, Paperclip } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { ContextMenu } from '@/components/context-menu'
import { issueMenu, type IssueActions } from '@/lib/actions'
import type { PointerSortHandleProps } from '@/lib/use-pointer-sort'
import { PRIORITY_META } from '@/lib/meta'
import { TaskCompletion, TaskRow, TaskTitle } from '@/components/tasks/task-row-controls'
import type { TriageRowProps } from '@/components/tasks/task-triage'
import { useApp } from '@/lib/store'
import type { Issue } from '@/lib/types'
import { useUI } from '@/lib/ui'
import { cn } from '@/lib/utils'

import { DueChip, PriorityIcon, ProjectChip } from './issue-bits'
import { ActionButton } from '@/components/sdk-controls'

//=====> Issue Row <=====//

export function IssueRow({
  issue,
  showProject = true,
  showDue = true,
  className,
  draggable = false,
  dragging = false,
  dropTarget = false,
  depth = 0,
  handleProps,
  selection,
}: {
  issue: Issue
  showProject?: boolean
  showDue?: boolean
  className?: string
  draggable?: boolean
  dragging?: boolean
  dropTarget?: boolean
  /** 0 for a root task, 1 for a direct subtask. */
  depth?: number
  handleProps?: PointerSortHandleProps
  selection?: TriageRowProps
}) {
  //===> Read State & UI <===//
  const { state, toggleIssueDone, deleteIssue } = useApp()
  const { openIssueDialog } = useUI()
  const navigate = useNavigate()

  //===> Local Menu State <===//
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  //===> Derive Display Values <===//
  const project = state.projects.find((candidate) => candidate.id === issue.projectId)
  const extras = state.issueExtras[issue.id]
  const checklistDone = extras?.checklist.filter((item) => item.done).length ?? 0
  const subtaskCount = state.issues.filter(
    (candidate) => state.issueExtras[candidate.id]?.parentId === issue.id,
  ).length
  const done = issue.status === 'done'
  const blockers = (extras?.blockedBy ?? []).map((id) => state.issues.find((candidate) => candidate.id === id)).filter(Boolean) as typeof state.issues
  const unresolvedBlockers = blockers.filter((blocker) => blocker.status !== 'done')

  //===> Build Action Handlers <===//
  const actions: IssueActions = {
    edit: () => openIssueDialog({ issueId: issue.id }),
    toggleDone: () => toggleIssueDone(issue.id),
    openProject: (target) => navigate(`/projects/${target.id}`),
    remove: () => {
      //===> Guard Clause: Confirm Delete <===//
      if (!window.confirm(`Delete ${issue.key}? This cannot be undone.`)) return
      deleteIssue(issue.id)
    },
    copyKey: () => {
      void navigator.clipboard?.writeText(issue.key)
    },
  }

  return (
    <>
      <TaskRow
        {...selection}
        role={selection ? 'group' : undefined}
        aria-label={selection ? `${issue.key} ${issue.title}` : undefined}
        onClick={selection?.onClick ?? actions.edit}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setMenu({ x: event.clientX, y: event.clientY })
        }}
        onKeyDown={(event) => {
          selection?.onKeyDown?.(event)
          //===> Keyboard Menu (Shift+F10) <===//
          if (!event.shiftKey || event.key !== 'F10') return
          event.preventDefault()
          const rect = event.currentTarget.getBoundingClientRect()
          setMenu({ x: rect.left + 32, y: rect.top + 16 })
        }}
        tabIndex={selection?.tabIndex ?? 0}
        data-issue-row
        data-sort-id={issue.id}
        data-depth={depth}
        style={{ paddingInlineStart: 12 + depth * 18 }}
        className={cn(
          depth > 0 && 'bg-surface-2/20',
          dragging && 'opacity-40',
          dropTarget && 'bg-accent-soft/15',
          selection && 'cursor-pointer',
          selection?.['aria-current'] && 'bg-accent-soft hover:bg-accent-soft focus-visible:bg-accent-soft',
          className,
        )}
      >
        {depth > 0 ? (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-px bg-line"
            style={{ insetInlineStart: 8 + (depth - 1) * 18 }}
          />
        ) : null}
        {dropTarget ? (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 start-0 w-[2px] rounded-full bg-accent"
          />
        ) : null}
        {draggable ? (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Drag issue to reorder"
            title="Drag to reorder"
            {...handleProps}
            className="grid size-3 shrink-0 cursor-grab touch-none place-items-center text-fg-subtle opacity-40 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          >
            <GripVertical className="size-3" />
          </span>
        ) : null}

        <TaskCompletion status={issue.status} onToggle={() => toggleIssueDone(issue.id)} />

        <span className="hidden w-[58px] shrink-0 font-mono text-[10.5px] tracking-tight text-fg-subtle sm:block">
          {issue.key}
        </span>

        <TaskTitle title={issue.title} done={done} onOpen={selection ? undefined : actions.edit} />
        {unresolvedBlockers.length > 0 ? (
          <span className="rounded border border-danger/30 bg-danger/5 px-1.5 py-px text-[10px] text-danger" title={`Blocked by ${unresolvedBlockers.map((b) => b.key).join(', ')}`}>
            Blocked
          </span>
        ) : null}

        {issue.labels.length > 0 ? (
          <span className="hidden shrink-0 items-center gap-1 md:flex">
            {issue.labels.slice(0, 2).map((label) => (
              <span
                key={label}
                className="rounded border border-line bg-surface-2 px-1.5 py-px text-[10px] text-fg-muted"
              >
                {label}
              </span>
            ))}
          </span>
        ) : null}

        {extras && extras.checklist.length > 0 ? (
          <span
            className="hidden shrink-0 items-center gap-0.5 text-[9.5px] text-fg-subtle sm:flex"
            title={`${checklistDone}/${extras.checklist.length} checklist items`}
          >
            <CheckSquare className="size-3" />
            {checklistDone}/{extras.checklist.length}
          </span>
        ) : null}
        {subtaskCount > 0 ? (
          <span
            className="hidden shrink-0 items-center gap-0.5 text-[9.5px] text-fg-subtle sm:flex"
            title={`${subtaskCount} subtasks`}
          >
            <ListTree className="size-3" />
            {subtaskCount}
          </span>
        ) : null}
        {extras && extras.attachments.length > 0 ? (
          <span
            className="hidden shrink-0 items-center gap-0.5 text-[9.5px] text-fg-subtle sm:flex"
            title={`${extras.attachments.length} attachments`}
          >
            <Paperclip className="size-3" />
            {extras.attachments.length}
          </span>
        ) : null}
        {showDue ? <DueChip dueDate={issue.dueDate} className="hidden sm:inline-flex" /> : null}

        <span title={PRIORITY_META[issue.priority].label} className="shrink-0">
          <PriorityIcon priority={issue.priority} />
        </span>

        {showProject ? (
          project ? (
            <ProjectChip project={project} className="hidden w-[112px] shrink-0 lg:flex" />
          ) : (
            <span className="hidden w-[112px] shrink-0 text-[11px] text-fg-subtle/70 lg:block">
              Personal
            </span>
          )
        ) : null}

        <ActionButton
          type="button"
          aria-label="Issue actions"
          title="Issue actions"
          onClick={(event) => {
            event.stopPropagation()
            const rect = event.currentTarget.getBoundingClientRect()
            setMenu({ x: rect.right - 8, y: rect.bottom + 4 })
          }}
          className="grid size-5 shrink-0 place-items-center rounded text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        >
          <MoreHorizontal className="size-3.5" />
        </ActionButton>
      </TaskRow>

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={issueMenu(issue, project, actions)}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </>
  )
}
