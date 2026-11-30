/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Filtering & Grouping
 * ===> 03 - Page & Filter Primitive
 */

import { useMemo, useState, type ReactNode } from 'react'
import { GripVertical, ListChecks, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { DragOverlay } from '@/components/drag-overlay'
import { IssueList } from '@/components/issue-list'
import { StatusIcon } from '@/components/issue-bits'
import {
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Select,
} from '@/components/ui'
import { getStats } from '@/lib/derive'
import { PRIORITY_META, PRIORITY_ORDER, STATUS_META, STATUS_ORDER } from '@/lib/meta'
import { plainText } from '@/lib/rich-text'
import { useApp } from '@/lib/store'
import type { Issue, Priority, Status, WorkflowStatus } from '@/lib/types'
import { usePointerSort } from '@/lib/use-pointer-sort'
import { useUI } from '@/lib/ui'
import { cn, pluralize, uid } from '@/lib/utils'

type PriorityFilter = Priority | 'all'
type BoardSort = 'task-order' | 'priority' | 'due-date' | 'newest' | 'title'

const BOARD_SORTS: { value: BoardSort; label: string }[] = [
  { value: 'task-order', label: 'Task order' },
  { value: 'priority', label: 'Priority' },
  { value: 'due-date', label: 'Due date' },
  { value: 'newest', label: 'Newest first' },
  { value: 'title', label: 'Title A–Z' },
]

const BOARD_COMPARATORS: Record<Exclude<BoardSort, 'task-order'>, (a: Issue, b: Issue) => number> = {
  priority: (a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority),
  'due-date': (a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31'),
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
}

export default function IssuesPage() {
  const { state, updateIssue, saveWorkflowStatus, removeWorkflowStatus } = useApp()
  const [view, setView] = useState<'list' | 'board'>('list')
  const [boardSort, setBoardSort] = useState<BoardSort>('task-order')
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
  const boardIssues = boardSort === 'task-order' ? visible : [...visible].sort(BOARD_COMPARATORS[boardSort])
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

  const { draggingId, overId, pointer, handleProps } = usePointerSort({
    itemSelector: '[data-board-column]',
    horizontalScrollId: 'issue-board-scroll',
    canDrop: (id, targetId) => {
      const issue = visible.find((entry) => entry.id === id)
      return !!issue && statusOf(issue) !== targetId
    },
    onReorder: (id, targetId) => {
      const destination = statuses.find((status) => status.id === targetId)
      if (destination) moveIssue(id, destination)
    },
  })
  const dragged = visible.find((issue) => issue.id === draggingId)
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
            {view === 'board' && (
              <Select
                className="h-8 w-32 text-[12.5px]"
                aria-label="Sort board cards"
                value={boardSort}
                onChange={(event) => setBoardSort(event.target.value as BoardSort)}
              >
                {BOARD_SORTS.map((sort) => <option key={sort.value} value={sort.value}>{sort.label}</option>)}
              </Select>
            )}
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
        <div id="issue-board-scroll" className="flex gap-3 overflow-x-auto pb-2">
          {statuses.filter((status) => statusFilter === 'all' || status.id === statusFilter).map((status) => (
            <Card
              key={status.id}
              data-board-column
              data-sort-id={status.id}
              className={cn('w-64 shrink-0 p-3', overId === status.id && 'border-accent bg-accent/5')}
            >
              <div className="mb-3 flex items-center gap-2">
                <StatusIcon status={status.role} />
                <h2 className="flex-1 text-sm font-medium">{status.label}</h2>
                <Count value={counts.get(status.id) ?? 0} />
                <IconButton label={`New ${status.label} issue`} onClick={() => addIssue(status.role, status.id === status.role ? undefined : status.id)}>
                  <Plus className="size-3.5" />
                </IconButton>
              </div>
              <div className="space-y-2">
                {boardIssues.filter((issue) => statusOf(issue) === status.id).map((issue) => (
                  <div key={issue.id} className={cn('rounded-control border border-line bg-surface-2 p-2', draggingId === issue.id && 'opacity-55')}>
                    <div className="mb-2 flex items-start gap-1.5">
                      <IconButton
                        label={`Drag ${issue.key}`}
                        className="size-7 touch-none cursor-grab active:cursor-grabbing"
                        {...handleProps(issue.id)}
                      >
                        <GripVertical className="size-4" />
                      </IconButton>
                      <button
                        type="button"
                        className="min-w-0 flex-1 rounded-control text-start text-[12px] leading-4 focus-visible:outline-2 focus-visible:outline-accent"
                        onClick={() => openIssueDialog({ issueId: issue.id })}
                      >
                        <span className="block text-[10px] leading-4 text-fg-subtle">{issue.key}</span>
                        {issue.title}
                      </button>
                    </div>
                    <Select className="h-7 w-full text-[11px]" aria-label={`Move ${issue.key} to status`} value={statusOf(issue)} onChange={(event) => {
                      const next = statuses.find((option) => option.id === event.target.value)
                      if (next) moveIssue(issue.id, next)
                    }}>
                      {statuses.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </Select>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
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
      <DragOverlay pointer={pointer} label={dragged ? `${dragged.key} · ${dragged.title}` : 'Task'} />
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
