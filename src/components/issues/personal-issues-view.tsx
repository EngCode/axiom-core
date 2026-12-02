/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Shared Personal Issues View
 * ===> 03 - Status Filter Controls
 */

import { useMemo, useState, type ReactNode } from 'react'
import { GripVertical, ListChecks, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { ActivityTimeline } from '@/components/activity/activity-timeline'
import { personalWorkflowStatuses } from '@/lib/personal/workflow-order'
import { projectIssuesPath } from '@/lib/personal/issues-route'
import { TaskTriage } from '@/components/tasks/task-triage'
import { isBlockedTask } from '@/lib/task-triage'
import { TaskBoard, TaskBoardSortPicker } from '@/components/tasks/task-board'
import { WorkflowStatusDialog } from '@/components/tasks/workflow-status-dialog'
import { IssueList } from '@/components/issues/issue-list'
import { StatusIcon } from '@/components/issues/issue-bits'
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
} from '@/components/ui'
import { sortTaskBoard, type TaskBoardSort } from '@/lib/derive'
import { PRIORITY_META, PRIORITY_ORDER, STATUS_META, STATUS_ORDER } from '@/lib/meta'
import { useApp } from '@/lib/store'
import type { Priority, Status, WorkflowStatus } from '@/lib/types'
import { useUI } from '@/lib/ui'
import { cn, pluralize, uid } from '@/lib/utils'

type PriorityFilter = Priority | 'all'
export function PersonalIssuesView({ projectId }: { projectId?: string }) {
  const { state, updateIssue, reorderWorkflowStatus, saveWorkflowStatus, removeWorkflowStatus } = useApp()
  const [boardSort, setBoardSort] = useState<TaskBoardSort>('task-order')
  const { openIssueDialog } = useUI()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const requestedView = searchParams.get('view')
  const view = requestedView === 'board' || requestedView === 'activity' || requestedView === 'triage' ? requestedView : 'list'
  const blockedOnly = searchParams.get('signal') === 'blocked'
  const [ordering, setOrdering] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [query, setQuery] = useState('')
  const [manageStatuses, setManageStatuses] = useState(false)
  const statuses = personalWorkflowStatuses(state)
  const selectedStatus = statuses.some(({ id }) => id === statusFilter) ? statusFilter : 'all'
  function statusOf(issue: (typeof state.issues)[number]) {
    const id = state.issueExtras[issue.id]?.workflowStatusId
    return statuses.find((status) => status.id === id && status.role === issue.status)?.id ?? issue.status
  }

  const scoped = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return state.issues.filter((issue) => {
      if (projectId && issue.projectId !== projectId) return false
      if (priorityFilter !== 'all' && issue.priority !== priorityFilter) return false
      if (needle) {
        const haystack = `${issue.title} ${issue.key} ${issue.labels.join(' ')}`.toLowerCase()
        if (!haystack.includes(needle)) return false
      }
      return true
    })
  }, [state.issues, projectId, priorityFilter, query])

  const statusLabels = new Map(statuses.map(({ id, label }) => [id, label]))
  const labelOf = (task: (typeof state.issues)[number]) => statusLabels.get(statusOf(task)) ?? STATUS_META[task.status].label
  const filtered = blockedOnly ? scoped.filter((task) => isBlockedTask(task.status, labelOf(task), task.labels)) : scoped

  const counts = new Map<string, number>()
  for (const issue of filtered) {
    const id = statusOf(issue)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }

  const visible = selectedStatus === 'all' || ordering ? filtered : filtered.filter((issue) => statusOf(issue) === selectedStatus)
  const boardIssues = view === 'board' ? sortTaskBoard(visible, boardSort) : []
  const hasFilters = blockedOnly || selectedStatus !== 'all' || priorityFilter !== 'all' || query.trim() !== ''

  function setView(value: string) {
    setOrdering(false)
    const next = new URLSearchParams(searchParams)
    if (value === 'list') next.delete('view')
    else next.set('view', value)
    setSearchParams(next, { replace: true })
  }

  function clearFilters() {
    if (blockedOnly) {
      const next = new URLSearchParams(searchParams)
      next.delete('signal')
      setSearchParams(next, { replace: true })
    }
    setStatusFilter('all')
    setPriorityFilter('all')
    setQuery('')
  }

  function moveIssue(issueId: string, destination: WorkflowStatus) {
    updateIssue(issueId, { status: destination.role }, destination.id === destination.role ? null : destination.id)
  }

  function addIssue(status?: Status, workflowStatusId?: string) {
    openIssueDialog({
      status,
      workflowStatusId,
      projectId: projectId ?? null,
    })
  }

  return (
    <section aria-label={projectId ? 'Project issues' : 'Workspace issues'} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select className="h-8 w-28 text-[12.5px]" aria-label="Task view" value={view}
          onChange={(event) => setView(event.target.value)}>
          <option value="list">List</option>
          <option value="board">Board</option>
          <option value="activity">Activity</option>
          <option value="triage">Triage</option>
        </Select>
        {view === 'board' && !ordering && <TaskBoardSortPicker value={boardSort} onChange={setBoardSort} />}
        {view !== 'activity' && (
          <>
            {view !== 'triage' && <Button size="sm" variant="secondary" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>
              <GripVertical className="size-3.5" />
              {ordering ? 'Done reordering' : 'Reorder statuses'}
            </Button>}
            <Button variant="secondary" size="sm" onClick={() => setManageStatuses(true)}>
              <ListChecks className="size-3.5" />
              Manage statuses
            </Button>
            {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
          </>
        )}
        <Button variant="primary" size="sm" className="ms-auto" onClick={() => addIssue()}>
          <Plus className="size-3.5" />
          New issue
        </Button>
      </div>

      {ordering && view !== 'activity' && (
        <p className="px-1 text-[11px] text-fg-muted" role="status">
          Drag a status grip or focus it and use the arrow keys to reorder.
        </p>
      )}

      {view === 'activity' ? (
        <Card className="px-4 py-2">
          <ActivityTimeline showSubject entries={state.history.filter((entry) =>
            entry.taskId !== null && (!projectId || entry.projectIds.includes(projectId)))} />
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
            <div className="flex flex-wrap items-center gap-1">
              <FilterPill active={selectedStatus === 'all'} disabled={ordering} onClick={() => setStatusFilter('all')}>
                All
                <Count value={filtered.length} />
              </FilterPill>
              {statuses.map((status) => (
                <FilterPill
                  key={status.id}
                  active={selectedStatus === status.id}
                  disabled={ordering} onClick={() => setStatusFilter(selectedStatus === status.id ? 'all' : status.id)}
                >
                  <StatusIcon status={status.role} />
                  {status.label}
                  <Count value={counts.get(status.id) ?? 0} />
                </FilterPill>
              ))}
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center xl:justify-end">
              <div className="relative min-w-0 flex-1 sm:max-w-[220px]">
                <Search className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter issues…"
                  aria-label="Filter issues"
                  className="h-8 ps-8 text-[12.5px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-3.5 shrink-0 text-fg-subtle" />
                {!projectId && <Select
                  value="all"
                  onChange={(event) => {
                    if (event.target.value !== 'all') navigate(projectIssuesPath(event.target.value, searchParams))
                  }}
                  aria-label="Filter by project"
                  className="h-8 w-[140px] text-[12px]"
                >
                  <option value="all">All projects</option>
                  {state.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </Select>}
                <Select
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}
                  aria-label="Filter by priority"
                  className="h-8 w-[130px] text-[12px]"
                >
                  <option value="all">Any priority</option>
                  {PRIORITY_ORDER.map((priority) => (
                    <option key={priority} value={priority}>
                      {PRIORITY_META[priority].label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          {blockedOnly && <p className="text-xs text-fg-muted">Blocked issues</p>}
          {view === 'triage' ? (
            <TaskTriage tasks={visible.map((task) => ({ ...task, statusLabel: labelOf(task) }))}
              emptyMessage={blockedOnly ? 'No open issues have a Blocked status or label.' : undefined}
              renderActivity={(id) => <ActivityTimeline entries={state.history.filter((entry) => entry.taskId === id)} />}
              onOpen={(id) => openIssueDialog({ issueId: id })} />
          ) : view === 'board' ? (
            <TaskBoard
              tasks={boardIssues}
              statuses={statuses}
              visibleStatus={ordering ? 'all' : selectedStatus}
              onStatusReorder={ordering ? reorderWorkflowStatus : undefined}
              statusOf={statusOf}
              onOpen={(issue) => openIssueDialog({ issueId: issue.id })}
              onAdd={(status) => addIssue(status.role, status.id === status.role ? undefined : status.id)}
              onMove={(issue, destination) => moveIssue(issue.id, destination)}
            />
          ) : visible.length === 0 && !ordering ? (
            <Card>
              <EmptyState
                icon={<Search className="size-4" />}
                title={hasFilters ? 'No issues match those filters' : 'No issues yet'}
                description={
                  hasFilters
                    ? 'Try a different search term, or clear the filters to see everything.'
                    : 'Create the first task and it will show up here, grouped by status.'
                }
                action={
                  hasFilters ? (
                    <Button size="sm" variant="secondary" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : (
                    <Button size="sm" variant="primary" onClick={() => addIssue()}>
                      <Plus className="size-3.5" />
                      New issue
                    </Button>
                  )
                }
              />
            </Card>
          ) : (
            <div className="space-y-3">
              <IssueList issues={visible} statuses={statuses} statusOf={statusOf} onAdd={addIssue}
                showProject={!projectId} onStatusReorder={ordering ? reorderWorkflowStatus : undefined} />
              {!ordering && <p className="px-1 text-[10.5px] text-fg-subtle">
                Showing {pluralize(visible.length, 'issue')}
                {visible.length !== scoped.length ? ` of ${scoped.length}` : ''}. Drag rows to
                reorder · click a row to edit · click the circle to complete.
              </p>}
            </div>
          )}
        </>
      )}
      {manageStatuses && <WorkflowStatusDialog customStatuses={state.workflowStatuses ?? []} roles={STATUS_ORDER}
        onSave={(status) => {
          saveWorkflowStatus({ ...status, id: status.id || uid() })
          return true
        }}
        onRemove={(id) => {
          removeWorkflowStatus(id)
          if (statusFilter === id) setStatusFilter('all')
          return true
        }}
        onClose={() => setManageStatuses(false)} />}
    </section>
  )
}

function FilterPill({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
        active
          ? 'border-accent/40 bg-accent-soft text-fg'
          : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

function Count({ value }: { value: number }) {
  return <span className="text-[10px] text-fg-subtle tabular-nums">{value}</span>
}
