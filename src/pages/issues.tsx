/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Filtering & Grouping
 * ===> 03 - Page & Filter Primitive
 */

import { useMemo, useState, type ReactNode } from 'react'
import { ListChecks, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { TaskBoard, TaskBoardSortPicker } from '@/components/tasks/task-board'
import { IssueList } from '@/components/issues/issue-list'
import { StatusIcon } from '@/components/issues/issue-bits'
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
} from '@/components/ui'
import { getStats, sortTaskBoard, type TaskBoardSort } from '@/lib/derive'
import { PRIORITY_META, PRIORITY_ORDER, STATUS_META, STATUS_ORDER } from '@/lib/meta'
import { plainText } from '@/lib/rich-text'
import { useApp } from '@/lib/store'
import type { Priority, Status, WorkflowStatus } from '@/lib/types'
import { useUI } from '@/lib/ui'
import { cn, pluralize, uid } from '@/lib/utils'

type PriorityFilter = Priority | 'all'
export default function IssuesPage() {
  const { state, updateIssue, saveWorkflowStatus, removeWorkflowStatus } = useApp()
  const [view, setView] = useState<'list' | 'board'>('list')
  const [boardSort, setBoardSort] = useState<TaskBoardSort>('task-order')
  const { openIssueDialog } = useUI()
  const [searchParams, setSearchParams] = useSearchParams()

  const projectFilter = searchParams.get('project') ?? 'all'
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [query, setQuery] = useState('')
  const [editingStatus, setEditingStatus] = useState<WorkflowStatus | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const statuses: WorkflowStatus[] = [
    ...STATUS_ORDER.map((role) => ({ id: role, role, label: STATUS_META[role].label })),
    ...(state.workflowStatuses ?? []),
  ]
  function statusOf(issue: (typeof state.issues)[number]) {
    const id = state.issueExtras[issue.id]?.workflowStatusId
    return statuses.find((status) => status.id === id && status.role === issue.status)?.id ?? issue.status
  }

  const currentProject = state.projects.find((project) => project.id === projectFilter)
  const stats = getStats(state.issues)

  const scoped = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return state.issues.filter((issue) => {
      if (projectFilter !== 'all' && issue.projectId !== projectFilter) return false
      if (priorityFilter !== 'all' && issue.priority !== priorityFilter) return false
      if (needle) {
        const haystack = `${issue.title} ${issue.key} ${issue.labels.join(' ')}`.toLowerCase()
        if (!haystack.includes(needle)) return false
      }
      return true
    })
  }, [state.issues, projectFilter, priorityFilter, query])

  const counts = new Map<string, number>()
  for (const issue of scoped) {
    const id = statusOf(issue)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }

  const visible = statusFilter === 'all' ? scoped : scoped.filter((issue) => statusOf(issue) === statusFilter)
  const boardIssues = sortTaskBoard(visible, boardSort)
  const hasFilters = projectFilter !== 'all' || statusFilter !== 'all' || priorityFilter !== 'all' || query.trim() !== ''

  function setProjectFilter(value: string) {
    const next = new URLSearchParams(searchParams)
    if (value === 'all') next.delete('project')
    else next.set('project', value)
    setSearchParams(next, { replace: true })
  }

  function clearFilters() {
    setProjectFilter('all')
    setStatusFilter('all')
    setPriorityFilter('all')
    setQuery('')
  }

  function moveIssue(issueId: string, destination: WorkflowStatus) {
    updateIssue(issueId, { status: destination.role }, destination.id === destination.role ? null : destination.id)
  }

  const storedStatus = state.workflowStatuses?.find((status) => status.id === editingStatus?.id)

  function closeStatusManager() {
    setEditingStatus(null)
    setConfirmRemove(false)
  }

  function addIssue(status?: Status, workflowStatusId?: string) {
    openIssueDialog({
      status,
      workflowStatusId,
      projectId: projectFilter === 'all' ? null : projectFilter,
    })
  }

  return (
    <div className="animate-fade-in space-y-4">
      <PageHeader
        eyebrow={currentProject ? `${currentProject.key} · Project` : 'Workspace'}
        title={currentProject ? currentProject.name : 'Issues'}
        description={
          currentProject
            ? plainText(currentProject.description) || 'Every task collected under this project.'
            : `All ${stats.total} tasks in one place, grouped by status. ${stats.open} still open.`
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditingStatus({ id: '', label: '', role: 'in_progress' })}>
              <ListChecks className="size-3.5" />
              Manage statuses
            </Button>
            <Select className="h-8 w-24 text-[12.5px]" aria-label="Task view" value={view} onChange={(event) => setView(event.target.value === 'board' ? 'board' : 'list')}>
              <option value="list">List</option>
              <option value="board">Board</option>
            </Select>
            {view === 'board' && <TaskBoardSortPicker value={boardSort} onChange={setBoardSort} />}
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
            <Button variant="primary" size="sm" onClick={() => addIssue()}>
              <Plus className="size-3.5" />
              New issue
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-1">
          <FilterPill active={statusFilter === 'all'} onClick={() => setStatusFilter('all')}>
            All
            <Count value={scoped.length} />
          </FilterPill>
          {statuses.map((status) => (
            <FilterPill
              key={status.id}
              active={statusFilter === status.id}
              onClick={() => setStatusFilter(statusFilter === status.id ? 'all' : status.id)}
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
            <Select
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              aria-label="Filter by project"
              className="h-8 w-[140px] text-[12px]"
            >
              <option value="all">All projects</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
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

      {view === 'board' ? (
        <TaskBoard
          tasks={boardIssues}
          statuses={statuses}
          visibleStatus={statusFilter}
          statusOf={statusOf}
          onOpen={(issue) => openIssueDialog({ issueId: issue.id })}
          onAdd={(status) => addIssue(status.role, status.id === status.role ? undefined : status.id)}
          onMove={(issue, destination) => moveIssue(issue.id, destination)}
        />
      ) : visible.length === 0 ? (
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
          <IssueList issues={visible} onAdd={addIssue} />
          <p className="px-1 text-[10.5px] text-fg-subtle">
            Showing {pluralize(visible.length, 'issue')}
            {visible.length !== state.issues.length ? ` of ${state.issues.length}` : ''}. Drag rows to
            reorder · click a row to edit · click the circle to complete.
          </p>
        </div>
      )}
      <Modal open={editingStatus !== null} label="Manage task statuses" onClose={closeStatusManager}>
        {editingStatus && (
          <form onSubmit={(event) => {
            event.preventDefault()
            const label = editingStatus.label.trim()
            if (confirmRemove || !label || statuses.some((status) => status.id !== editingStatus.id && status.label.toLowerCase() === label.toLowerCase())) return
            saveWorkflowStatus({ ...editingStatus, label, id: editingStatus.id || uid() })
            closeStatusManager()
          }}>
            <div className="space-y-3 px-5 pt-5 pb-4">
              <h2 className="text-[15px] font-semibold text-fg">Manage statuses</h2>
              <Field label="Custom status">
                <Select aria-label="Status to edit" value={editingStatus.id} onChange={(event) => {
                  const definition = state.workflowStatuses?.find((status) => status.id === event.target.value)
                  setEditingStatus(definition ?? { id: '', label: '', role: 'in_progress' })
                  setConfirmRemove(false)
                }}>
                  <option value="">Add status</option>
                  {state.workflowStatuses?.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
                </Select>
              </Field>
              <Field label="Name">
                <Input aria-label="Status name" required value={editingStatus.label} onChange={(event) => setEditingStatus({ ...editingStatus, label: event.target.value })} />
              </Field>
              <Field label="Workflow role">
                <Select aria-label="Workflow role" disabled={Boolean(storedStatus)} value={editingStatus.role} onChange={(event) => setEditingStatus({ ...editingStatus, role: event.target.value as Status })}>
                  {STATUS_ORDER.map((role) => <option key={role} value={role}>{STATUS_META[role].label}</option>)}
                </Select>
              </Field>
              {confirmRemove && storedStatus && (
                <p role="status" className="rounded-control border border-danger/25 bg-danger/10 p-2.5 text-[12px] text-fg">
                  Remove {storedStatus.label}? Its tasks will move to {STATUS_META[storedStatus.role].label} and keep their completion state.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-4 py-3">
              {storedStatus && (
                <Button
                  size="sm"
                  variant="danger"
                  className="me-auto"
                  onClick={() => {
                    if (!confirmRemove) {
                      setConfirmRemove(true)
                      return
                    }
                    removeWorkflowStatus(storedStatus.id)
                    if (statusFilter === storedStatus.id) setStatusFilter('all')
                    closeStatusManager()
                  }}
                >
                  <Trash2 className="size-3.5" />
                  {confirmRemove ? 'Confirm removal' : 'Remove status'}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={confirmRemove ? () => setConfirmRemove(false) : closeStatusManager}>
                Cancel
              </Button>
              <Button type="submit" size="sm" variant="primary" disabled={confirmRemove || !editingStatus.label.trim() || statuses.some((status) => status.id !== editingStatus.id && status.label.toLowerCase() === editingStatus.label.trim().toLowerCase())}>
                Save status
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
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
