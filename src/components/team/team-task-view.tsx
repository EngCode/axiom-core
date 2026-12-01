/**======> Reference By Comment <======
 * ===> 01 - Team Task Filters
 * ===> 02 - Team Task View
 */

import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PriorityIcon } from '@/components/issues/issue-bits'
import { TaskBoard, TaskBoardSortPicker } from '@/components/tasks/task-board'
import { TaskCompletion, TaskRow, TaskTitle } from '@/components/tasks/task-row-controls'
import { TaskStatusSection } from '@/components/tasks/task-status-section'
import { Card, Input, Select } from '@/components/ui'
import { sortTaskBoard, type TaskBoardSort } from '@/lib/derive'
import type { Task, TaskStatus, TeamData } from '@/lib/team/team-api'
import { TEAM_COLUMNS } from '@/lib/team/team-workflow'

type TaskFilter = TaskStatus | 'all'

//=====> Team Task Filters <=====//

interface TeamTaskFiltersProps {
  projects: TeamData['projects']
  boardReady: boolean
  boardView: boolean
  workspaceTasksReady: boolean
  taskQuery: string
  taskFilter: TaskFilter
  projectFilter: string
  boardSort: TaskBoardSort
  setTaskQuery: (value: string) => void
  setTaskFilter: (value: TaskFilter) => void
  setProjectFilter: (value: string) => void
  setBoardSort: (value: TaskBoardSort) => void
  onViewChange: (isBoard: boolean) => void
}

export function TeamTaskFilters({
  projects, boardReady, boardView, workspaceTasksReady, taskQuery, taskFilter, projectFilter, boardSort,
  setTaskQuery, setTaskFilter, setProjectFilter, setBoardSort, onViewChange,
}: TeamTaskFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-36 flex-1 sm:max-w-60">
        <Search className="pointer-events-none absolute start-2.5 top-2 size-3.5 text-fg-subtle" />
        <Input className="h-8 ps-8 text-[12.5px]" placeholder="Filter tasks…" aria-label="Filter team tasks"
          value={taskQuery} onChange={(event) => setTaskQuery(event.target.value)} />
      </div>
      <Select className="h-8 w-32" aria-label="Filter team task status" value={taskFilter}
        onChange={(event) => setTaskFilter(event.target.value as TaskStatus | 'all')}>
        <option value="all">Any status</option>
        {TEAM_COLUMNS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </Select>
      {workspaceTasksReady && <Select className="h-8 w-40" aria-label="Filter team projects" value={projectFilter}
        onChange={(event) => setProjectFilter(event.target.value)}>
        <option value="all">All projects</option>
        {projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </Select>}
      {boardReady && <Select className="h-8 w-24" aria-label="Team project task view" value={boardView ? 'board' : 'list'}
        onChange={(event) => onViewChange(event.target.value === 'board')}>
        <option value="board">Board</option>
        <option value="list">List</option>
      </Select>}
      {boardReady && boardView && <TaskBoardSortPicker value={boardSort} onChange={setBoardSort} available={['task-order', 'priority', 'due-date', 'title']} />}
    </div>
  )
}

//=====> Team Task View <=====//

interface TeamTaskViewProps {
  data: TeamData
  boardView: boolean
  workspaceTasksReady: boolean
  taskList: Task[]
  taskFilter: TaskFilter
  boardSort: TaskBoardSort
  canWrite: boolean
  openTask: (task: Task) => void
  moveTask: (task: Task, status: TaskStatus) => void
  addTaskInStatus: (status: TaskStatus) => void
}

export function TeamTaskView({
  data, boardView, workspaceTasksReady, taskList, taskFilter, boardSort, canWrite, openTask, moveTask, addTaskInStatus,
}: TeamTaskViewProps) {
  return (
    <>
      {boardView && (
        <TaskBoard
          label="Shared task board"
          tasks={sortTaskBoard(taskList, boardSort)}
          statuses={TEAM_COLUMNS}
          statusOf={(task) => task.status}
          visibleStatus={taskFilter}
          onOpen={openTask}
          onAdd={canWrite ? (status) => { if (status.role !== 'backlog') addTaskInStatus(status.role) } : undefined}
          onMove={canWrite ? (task, status) => { if (status.role !== 'backlog') moveTask(task, status.role) } : undefined}
          metadata={(task) => (
            <div className="space-y-0.5 text-[11px] text-fg-muted">
              <div className="flex items-center gap-1.5">
                <PriorityIcon priority={task.priority ?? 'none'} />
                {task.dueDate && <span>Due {task.dueDate}</span>}
              </div>
              <div>{data.people.find((person) => person.id === task.assigneeId)?.name ?? 'Unassigned'}</div>
              <div className="text-[10px] text-fg-subtle">Updated by {task.updatedBy}</div>
            </div>
          )}
        />
      )}
      {!boardView && (
        <section aria-label="Shared task list" className="space-y-3">
          {!taskList.length && <Card className="px-4 py-5 text-sm text-fg-muted">No tasks match this view.</Card>}
          {TEAM_COLUMNS.map((status) => {
            const group = taskList.filter((task) => task.status === status.id)
            return (
              <TaskStatusSection key={status.id} status={status} count={group.length}
                onAdd={canWrite ? () => addTaskInStatus(status.role) : undefined}>
                {group.map((task) => {
                  const assignee = data.people.find((person) => person.id === task.assigneeId)?.name
                  const taskProject = data.projects.find((entry) => entry.id === task.projectId)
                  return (
                    <TaskRow key={task.id}>
                      <TaskCompletion status={task.status} onToggle={canWrite ? () => moveTask(task, task.status === 'done' ? 'todo' : 'done') : undefined} />
                      <TaskTitle title={task.title} done={task.status === 'done'} onOpen={() => openTask(task)} />
                      {workspaceTasksReady && taskProject && <Link className="max-w-36 truncate text-[11px] text-fg-muted hover:text-accent" to={`/team/projects/${encodeURIComponent(task.projectId)}`}>{taskProject.name}</Link>}
                      <PriorityIcon priority={task.priority ?? 'none'} />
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
