/**======> Reference By Comment <======
 * ===> 01 - Imports & Contract
 * ===> 02 - Issue List
 */

//=====> Imports & Contract <=====//

import { useState, type ReactNode } from 'react'
import { ChevronRight, Plus } from 'lucide-react'

import { DragOverlay } from '@/components/drag-overlay'
import { StatusIcon } from '@/components/issue-bits'
import { Button, Card, EmptyState, IconButton } from '@/components/ui'
import { STATUS_META, STATUS_ORDER } from '@/lib/meta'
import { useApp } from '@/lib/store'
import type { Issue, Status } from '@/lib/types'
import { usePointerSort } from '@/lib/use-pointer-sort'
import { cn } from '@/lib/utils'

import { IssueRow } from './issue-row'

export function IssueList({
  issues,
  onAdd,
  showProject = true,
  emptyTitle = 'No issues yet',
  emptyDescription = 'Create the first task and it will show up here, grouped by status.',
  className,
}: {
  issues: Issue[]
  onAdd: (status: Status, workflowStatusId?: string) => void
  showProject?: boolean
  emptyTitle?: string
  emptyDescription?: string
  className?: string
}) {
  //===> Read Hierarchy <===//
  const { state, reorderIssues, updateIssue } = useApp()
  const statuses = [
    ...STATUS_ORDER.map((role) => ({ id: role, role, label: STATUS_META[role].label })),
    ...(state.workflowStatuses ?? []),
  ]
  function statusOf(issue: Issue) {
    const id = state.issueExtras[issue.id]?.workflowStatusId
    return statuses.find((status) => status.id === id && status.role === issue.status)?.id ?? issue.status
  }
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const visibleIds = new Set(issues.map((issue) => issue.id))
  const parentOf = (issue: Issue) => state.issueExtras[issue.id]?.parentId ?? null

  const roots = issues.filter((issue) => {
    const parentId = parentOf(issue)
    return !parentId || !visibleIds.has(parentId)
  })

  const childrenByParent = new Map<string, Issue[]>()
  for (const issue of issues) {
    const parentId = parentOf(issue)
    if (!parentId || !visibleIds.has(parentId)) continue
    childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), issue])
  }

  //===> Hierarchy-Aware Sorting <===//
  const { draggingId, overId, pointer, handleProps } = usePointerSort({
    onReorder: (id, targetId) => {
      const dragged = issues.find((issue) => issue.id === id)
      const target = issues.find((issue) => issue.id === targetId)
      if (!dragged || !target || parentOf(dragged) !== parentOf(target)) return
      if (parentOf(dragged) === null && statusOf(dragged) !== statusOf(target)) {
        const destination = statusOf(target)
        updateIssue(id, { status: target.status }, destination === target.status ? null : destination)
      }
      reorderIssues(id, targetId)
    },
    canDrop: (id, targetId) => {
      const dragged = issues.find((issue) => issue.id === id)
      const target = issues.find((issue) => issue.id === targetId)
      if (!dragged || !target) return false
      return parentOf(dragged) === parentOf(target)
    },
    itemSelector: '[data-issue-row]',
  })

  //===> Empty State <===//
  if (issues.length === 0) {
    return (
      <Card className={className}>
        <EmptyState
          icon={<StatusIcon status="todo" className="size-4" />}
          title={emptyTitle}
          description={emptyDescription}
          action={
            <Button size="sm" variant="primary" onClick={() => onAdd('todo')}>
              <Plus className="size-3.5" />
              New issue
            </Button>
          }
        />
      </Card>
    )
  }

  //===> Render A Parent Row + Descendants <===//
  function renderBranch(issue: Issue, depth: number): ReactNode {
    const children = childrenByParent.get(issue.id) ?? []
    return (
      <div key={issue.id}>
        <IssueRow
          issue={issue}
          showProject={showProject && depth === 0}
          draggable
          depth={depth}
          dragging={draggingId === issue.id}
          dropTarget={overId === issue.id}
          handleProps={handleProps(issue.id)}
        />
        {children.map((child) => renderBranch(child, depth + 1))}
      </div>
    )
  }

  function branchSize(issue: Issue): number {
    const children = childrenByParent.get(issue.id) ?? []
    return 1 + children.reduce((total, child) => total + branchSize(child), 0)
  }

  const dragged = issues.find((issue) => issue.id === draggingId)

  return (
    <>
      <div className={cn('space-y-3', className)}>
        {statuses.map(({ id, role, label }) => {
          const group = roots.filter((issue) => statusOf(issue) === id)
          if (group.length === 0) return null

          const total = group.reduce((sum, issue) => sum + branchSize(issue), 0)
          const subtasks = total - group.length

          return (
            <Card key={id}>
              <div className="flex items-center gap-2 px-3 py-2">
                <IconButton
                  label={`${collapsed[id] ? 'Expand' : 'Collapse'} ${label}`}
                  aria-expanded={!collapsed[id]}
                  onClick={() => setCollapsed((previous) => ({ ...previous, [id]: !previous[id] }))}
                  className="size-7"
                >
                  <ChevronRight className={cn('size-3.5', !collapsed[id] && 'rotate-90')} />
                </IconButton>
                <StatusIcon status={role} />
                <h2 className="text-[12.5px] font-medium text-fg">{label}</h2>
                <span className="text-[10.5px] text-fg-subtle tabular-nums">{total}</span>
                {subtasks > 0 ? (
                  <span className="text-[10.5px] text-fg-subtle/70">
                    · {subtasks} subtask{subtasks === 1 ? '' : 's'}
                  </span>
                ) : null}
                <span className="hidden text-[10.5px] text-fg-subtle/70 sm:inline">
                  · {STATUS_META[role].hint}
                </span>
                <div className="ms-auto">
                  <IconButton
                    label={`New ${label.toLowerCase()} issue`}
                    onClick={() => onAdd(role, id === role ? undefined : id)}
                    className="size-7"
                  >
                    <Plus className="size-3.5" />
                  </IconButton>
                </div>
              </div>
              {!collapsed[id] && (
                <div className="border-t border-line/60">
                  {group.map((issue) => renderBranch(issue, 0))}
                </div>
              )}
            </Card>
          )
        })}
      </div>

      <DragOverlay
        pointer={pointer}
        label={dragged ? `${dragged.key} · ${dragged.title}` : 'Issue'}
      />
    </>
  )
}
