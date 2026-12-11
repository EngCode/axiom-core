/**======> Reference By Comment <======
 * ===> 01 - Team Task Filters
 * ===> 02 - Team Task View
 */

import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PriorityIcon } from '@/components/issues/issue-bits'
import { TaskBoard, TaskBoardSortPicker } from '@/components/tasks/task-board'
import { TaskBlockedBadge, TaskCompletion, TaskRow, TaskTitle } from '@/components/tasks/task-row-controls'
import { TaskStatusSection } from '@/components/tasks/task-status-section'
import { Button, Card, Input, Select } from '@/components/ui'
import { sortTaskBoard, type TaskBoardSort } from '@/lib/derive'
import { PRIORITY_META, PRIORITY_ORDER } from '@/lib/meta'
import type { SavedView, Task, TaskStatus, TeamData } from '@/lib/team/team-api'
import { teamColumnId, teamColumns } from '@/lib/team/team-workflow'
import type { WorkflowStatus } from '@/lib/types'

//=====> Team Task Filters <=====//

interface TeamTaskFiltersProps {
  projects: TeamData['projects']
  columns: WorkflowStatus[]
  boardReady: boolean
  boardView: boolean
  workspaceTasksReady: boolean
  taskQuery: string
  taskFilter: string
  projectFilter: string
  priorityFilter: string
  boardSort: TaskBoardSort
  setTaskQuery: (value: string) => void
  setTaskFilter: (value: string) => void
  setProjectFilter: (value: string) => void
  setPriorityFilter: (value: string) => void
  setBoardSort: (value: TaskBoardSort) => void
  triageView: boolean
  onViewChange: (view: 'board' | 'list' | 'triage') => void
  savedViews: SavedView[]
  savedViewId: string
  canWrite: boolean
  onSaveView: () => void
  onApplyView: (id: string) => void
  onDeleteView: (id: string) => void
}

export function TeamTaskFilters({
  projects, columns, boardReady, boardView, triageView, workspaceTasksReady, taskQuery, taskFilter, projectFilter, priorityFilter, boardSort,
  setTaskQuery, setTaskFilter, setProjectFilter, setPriorityFilter, setBoardSort, onViewChange,
  savedViews, savedViewId, canWrite, onSaveView, onApplyView, onDeleteView,
}: TeamTaskFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-36 flex-1 sm:max-w-60">
        <Search className="pointer-events-none absolute start-2.5 top-2 size-3.5 text-fg-subtle" />
        <Input controlSize="sm" className="ps-8 text-[12.5px]" placeholder="Filter tasks…" aria-label="Filter team tasks"
          value={taskQuery} onChange={(event) => setTaskQuery(event.target.value)} />
      </div>
      <Select controlSize="sm" className="w-32" aria-label="Filter team task status" value={taskFilter}
        onValueChange={(selectedValue) => setTaskFilter(selectedValue)}>
        <option value="all">Any status</option>
        {columns.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </Select>
      <Select controlSize="sm" className="w-32" aria-label="Filter team task priority" value={priorityFilter}
        onValueChange={(selectedValue) => setPriorityFilter(selectedValue)}>
        <option value="all">Any priority</option>
        {PRIORITY_ORDER.map((priority) => <option key={priority} value={priority}>{PRIORITY_META[priority].label}</option>)}
      </Select>
      {workspaceTasksReady && <Select controlSize="sm" className="w-40" aria-label="Filter team projects" value={projectFilter}
        onValueChange={(selectedValue) => setProjectFilter(selectedValue)}>
        <option value="all">All projects</option>
        {projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </Select>}
      {(boardReady || workspaceTasksReady) && <Select controlSize="sm" className="w-24" aria-label={boardReady ? 'Team project task view' : 'Team task view'}
        value={triageView ? 'triage' : boardView ? 'board' : 'list'}
        onValueChange={(selectedValue) => {
          const value = selectedValue
          onViewChange(value === 'triage' || value === 'board' ? value : 'list')
        }}>
        {boardReady && <option value="board">Board</option>}
        <option value="list">List</option>
        <option value="triage">Triage</option>
      </Select>}
      {boardReady && boardView && <TaskBoardSortPicker value={boardSort} onChange={setBoardSort} available={['task-order', 'priority', 'due-date', 'title']} />}
      {savedViews.length > 0 && (
        <Select controlSize="sm" className="w-36" aria-label="Saved views" value={savedViewId}
          onValueChange={(selectedValue) => { if (selectedValue) onApplyView(selectedValue) }}>
          <option value="">Saved views…</option>
          {savedViews.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </Select>
      )}
      {canWrite && (
        <Button size="sm" variant="secondary" onClick={onSaveView} title="Save the current filters as a named view">
          Save view
        </Button>
      )}
      {canWrite && savedViewId && (
        <Button size="sm" variant="ghost" onClick={() => onDeleteView(savedViewId)} title="Delete the selected saved view">
          Delete view
        </Button>
      )}
    </div>
  )
}

//=====> Team Task View <=====//

interface TeamTaskViewProps {
  data: TeamData
  boardView: boolean
  workspaceTasksReady: boolean
  taskList: Task[]
  taskFilter: string
  boardSort: TaskBoardSort
  canWrite: boolean
  blockerKeys: (task: Task) => string[]
  openTask: (task: Task) => void
  moveTask: (task: Task, status: TaskStatus, workflowStatusId?: string | null) => void
  addTaskInStatus: (status: TaskStatus, workflowStatusId?: string | null) => void
}

export function TeamTaskView({
  data, boardView, workspaceTasksReady, taskList, taskFilter, boardSort, canWrite, blockerKeys, openTask, moveTask, addTaskInStatus,
}: TeamTaskViewProps) {
  const columns = teamColumns(data)
  return (
    <>
      {boardView && (
        <TaskBoard
          label="Shared task board"
          tasks={sortTaskBoard(taskList, boardSort)}
          statuses={columns}
          statusOf={teamColumnId}
          visibleStatus={taskFilter}
          onOpen={openTask}
          onAdd={canWrite ? (status) => addTaskInStatus(status.role, status.id === status.role ? null : status.id) : undefined}
          onMove={canWrite ? (task, status) => moveTask(task, status.role, status.id === status.role ? null : status.id) : undefined}
          metadata={(task) => (
            <div className="space-y-0.5 text-[11px] text-fg-muted">
              <div className="flex items-center gap-1.5">
                <PriorityIcon priority={task.priority ?? 'none'} />
                <TaskBlockedBadge keys={blockerKeys(task)} />
                {task.dueDate && <span>Due {task.dueDate}</span>}
              </div>
              {task.labels?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {task.labels.map((label) => (
                    <span key={label} className="rounded border border-line bg-surface-2 px-1.5 py-px text-[10px] text-fg-muted">{label}</span>
                  ))}
                </div>
              )}
              <div>{data.people.find((person) => person.id === task.assigneeId)?.name ?? 'Unassigned'}</div>
              <div className="text-[10px] text-fg-subtle">Updated by {task.updatedBy}</div>
            </div>
          )}
        />
      )}
      {!boardView && (
        <section aria-label="Shared task list" className="space-y-3">
          {!taskList.length && <Card className="px-4 py-5 text-sm text-fg-muted">No tasks match this view.</Card>}
          {columns.map((status) => {
            const group = taskList.filter((task) => teamColumnId(task) === status.id)
            return (
              <TaskStatusSection key={status.id} status={status} count={group.length}
                onAdd={canWrite ? () => addTaskInStatus(status.role, status.id === status.role ? null : status.id) : undefined}>
                {group.map((task) => {
                  const assignee = data.people.find((person) => person.id === task.assigneeId)?.name
                  const taskProject = data.projects.find((entry) => entry.id === task.projectId)
                  return (
                    <TaskRow key={task.id}>
                      <TaskCompletion status={task.status} onToggle={canWrite ? () => moveTask(task, task.status === 'done' ? 'todo' : 'done', null) : undefined} />
                      <span className="shrink-0 text-[11px] text-fg-subtle">{task.key}</span>
                      <TaskTitle title={task.title} done={task.status === 'done'} onOpen={() => openTask(task)} />
                      <TaskBlockedBadge keys={blockerKeys(task)} />
                      {workspaceTasksReady && taskProject && <Link className="max-w-36 truncate text-[11px] text-fg-muted hover:text-accent" to={`/team/projects/${encodeURIComponent(task.projectId)}`}>{taskProject.name}</Link>}
                      <PriorityIcon priority={task.priority ?? 'none'} />
                      {task.labels?.length > 0 && (
                        <span className="hidden shrink-0 items-center gap-1 lg:flex">
                          {task.labels.slice(0, 2).map((label) => (
                            <span key={label} className="rounded border border-line bg-surface-2 px-1.5 py-px text-[10px] text-fg-muted">{label}</span>
                          ))}
                        </span>
                      )}
                      {task.dueDate && <span className="text-[11px] text-fg-muted">{task.dueDate}</span>}
                      <span className="text-[11px] text-fg-muted">{assignee ?? 'Unassigned'}</span>
                    </TaskRow>
                  )
                })}
              </TaskStatusSection>
            )
          })}
        </section>
      )}
    </>
  )
}
