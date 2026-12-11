/**======> Reference By Comment <======
 * ===> 01 - Team Project Overview
 */

import { Archive, ArchiveRestore, ArrowUpRight, CheckCircle2, CircleDashed, FolderKanban, GripVertical, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { BlockedTasksLink, ProjectOverviewPanels, ProjectProgressPanel } from '@/components/projects/project-overview-panels'
import { TaskBlockedBadge, TaskCompletion, TaskRow, TaskTitle } from '@/components/tasks/task-row-controls'
import { ProjectCard } from '@/components/projects/project-card'
import { StatisticCard, StatisticGrid } from '@/components/statistic-card'
import { DragOverlay } from '@/components/drag-overlay'
import { Button, Card, IconButton } from '@/components/ui'
import { PROJECT_COLORS, PROJECT_STATUS_META } from '@/lib/meta'
import { usePointerSort } from '@/lib/use-pointer-sort'
import { cn } from '@/lib/utils'
import type { TeamData, TeamProject, Task } from '@/lib/team/team-api'

//=====> Team Project Overview <=====//

interface TeamProjectOverviewProps {
  projects: TeamData['projects']
  canWrite: boolean
  canDelete: boolean
  pending: boolean
  onAddTask: (projectId: string) => void
  onStatus: (project: TeamProject, status: TeamProject['status']) => void
  onReorder: (project: TeamProject, beforeId: string | null) => void
  onDelete: (project: TeamProject) => void
}

export function TeamProjectOverview({ projects, canWrite, canDelete, pending, onAddTask, onStatus, onReorder, onDelete }: TeamProjectOverviewProps) {
  const navigate = useNavigate()
  const current = projects.filter(({ status }) => status !== 'done')
  const archived = projects.filter(({ status }) => status === 'done')
  const total = current.reduce((count, entry) => count + entry.taskCount, 0)
  const done = current.reduce((count, entry) => count + entry.doneCount, 0)
  const { draggingId, overId, pointer, handleProps } = usePointerSort({
    itemSelector: '[data-team-project-card]',
    onReorder: (id, beforeId) => {
      const entry = current.find((project) => project.id === id)
      if (entry && canWrite && !pending) onReorder(entry, beforeId)
    },
  })
  return (
    <>
      <StatisticGrid label="Team statistics" columns={3}>
        <StatisticCard label="Projects" value={current.length} icon={<FolderKanban className="size-4" />} />
        <StatisticCard label="Open tasks" value={total - done} icon={<CircleDashed className="size-4" />} tone="info" />
        <StatisticCard label="Completed" value={done} icon={<CheckCircle2 className="size-4" />} tone="success" />
      </StatisticGrid>
      <section aria-label="Shared projects" className="space-y-3">
        <h2 className="text-sm font-semibold">Shared projects</h2>
        {current.length === 0 && <Card className="p-5 text-sm text-fg-muted">No current shared projects.</Card>}
        <div className="project-card-grid grid gap-3">
          {current.map((entry, index) => {
            const href = `/team/projects/${encodeURIComponent(entry.id)}`
            return (
              <ProjectCard key={entry.id} title={entry.name} href={href} data-team-project-card data-sort-id={entry.id}
                subtitle={`${PROJECT_STATUS_META[entry.status].label} · Created by ${entry.createdBy}`}
                description={entry.description} done={entry.doneCount} total={entry.taskCount} color={PROJECT_COLORS[entry.color].hex}
                className={cn(draggingId === entry.id && 'opacity-40', overId === entry.id && 'ring-2 ring-accent/40')}
                onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) navigate(href) }}
                headerActions={canWrite && <>
                  {current.length > 1 && <IconButton label={`Reorder ${entry.name}`} disabled={pending}
                    className="cursor-grab touch-none active:cursor-grabbing" {...handleProps(entry.id)}
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                      event.preventDefault()
                      if (event.key === 'ArrowUp' && index > 0) onReorder(entry, current[index - 1].id)
                      if (event.key === 'ArrowDown' && index < current.length - 1) onReorder(entry, current[index + 2]?.id ?? null)
                    }}><GripVertical className="size-4" /></IconButton>}
                  <IconButton label={`Archive ${entry.name}`} disabled={pending} onClick={() => onStatus(entry, 'done')}>
                    <Archive className="size-4" />
                  </IconButton>
                </>}
                actions={<>
                  {canWrite && <Button size="sm" variant="secondary" onClick={() => onAddTask(entry.id)}>
                    <Plus className="size-3.5" /> Task
                  </Button>}
                  <Link className="ms-auto inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] text-fg-subtle hover:text-fg" to={href}>
                    Tasks <ArrowUpRight className="size-3" />
                  </Link>
                </>}
              />
            )
          })}
        </div>
      </section>
      {archived.length > 0 && <section aria-label="Archived projects" className="space-y-2">
        <h2 className="text-sm font-semibold">Archived</h2>
        {archived.map((entry) => (
          <Card key={entry.id} className="flex items-center gap-2 p-3">
            <FolderKanban aria-hidden="true" className="size-4 shrink-0" style={{ color: PROJECT_COLORS[entry.color].hex }} />
            <Link className="min-w-0 flex-1 truncate text-sm hover:text-accent" to={`/team/projects/${encodeURIComponent(entry.id)}`}>{entry.name}</Link>
            <span className="text-xs text-fg-muted">{entry.doneCount}/{entry.taskCount} done</span>
            {canWrite && <IconButton label={`Restore ${entry.name}`} disabled={pending} onClick={() => onStatus(entry, 'active')}>
              <ArchiveRestore className="size-4" />
            </IconButton>}
            {canDelete && <IconButton label={`Delete ${entry.name}`} disabled={pending} onClick={() => onDelete(entry)}>
              <Trash2 className="size-4 text-danger" />
            </IconButton>}
          </Card>
        ))}
      </section>}
      <DragOverlay pointer={pointer} label={current.find(({ id }) => id === draggingId)?.name ?? 'Project'} />
    </>
  )
}

export function TeamProjectSummary({ project, tasks, openTask, blockerKeys, blockedCount }: {
  project: TeamProject
  tasks: Task[]
  blockedCount: number
  blockerKeys: (task: Task) => string[]
  openTask: (task: Task) => void
}) {
  const open = tasks.filter(({ status }) => status !== 'done')
    .sort((left, right) => (left.dueDate ?? '9999').localeCompare(right.dueDate ?? '9999'))
  return (
    <ProjectOverviewPanels
      openCount={open.length}
      taskName="task"
      taskAction={<div className="flex items-center gap-2">
        <BlockedTasksLink count={blockedCount} to="?tab=tasks&view=triage&signal=blocked" />
        <Link to="?tab=tasks" className="text-[11px] text-fg-subtle hover:text-fg">All tasks</Link>
      </div>}
      progressPanel={<ProjectProgressPanel done={project.doneCount} total={project.taskCount} color={PROJECT_COLORS[project.color].hex}
        statusLabel={PROJECT_STATUS_META[project.status].label}
        targetDate={project.targetDate} details={[{ label: 'Created by', value: project.createdBy }]} />}
      rows={open.slice(0, 6).map((task) => (
        <TaskRow key={task.id}>
          <TaskCompletion status={task.status} />
          <span className="text-[11px] text-fg-subtle">{task.key}</span>
          <TaskTitle title={task.title} done={false} onOpen={() => openTask(task)} />
          <TaskBlockedBadge keys={blockerKeys(task)} />
          {task.dueDate && <span className="text-[11px] text-fg-muted">{task.dueDate}</span>}
        </TaskRow>
      ))}
    />
  )
}
