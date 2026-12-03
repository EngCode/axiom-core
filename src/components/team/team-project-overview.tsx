/**======> Reference By Comment <======
 * ===> 01 - Team Project Overview
 */

import { ArrowUpRight, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { BlockedTasksLink, ProjectOverviewPanels, ProjectProgressPanel } from '@/components/projects/project-overview-panels'
import { TaskCompletion, TaskRow, TaskTitle } from '@/components/tasks/task-row-controls'
import { ProjectCard } from '@/components/projects/project-card'
import { Button, Card } from '@/components/ui'
import type { TeamData, TeamProject, Task } from '@/lib/team/team-api'

//=====> Team Project Overview <=====//

interface TeamProjectOverviewProps {
  projects: TeamData['projects']
  canWrite: boolean
  onAddTask: (projectId: string) => void
}

export function TeamProjectOverview({ projects, canWrite, onAddTask }: TeamProjectOverviewProps) {
  const navigate = useNavigate()
  const total = projects.reduce((count, entry) => count + entry.taskCount, 0)
  const done = projects.reduce((count, entry) => count + entry.doneCount, 0)
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Projects', value: projects.length },
          { label: 'Open tasks', value: total - done },
          { label: 'Completed', value: done },
        ].map(({ label, value }) => (
          <Card key={label} className="px-4 py-3">
            <span className="block text-xs text-fg-muted">{label}</span>
            <span className="mt-1 block text-xl font-semibold tabular-nums">{value}</span>
          </Card>
        ))}
      </div>
      <section aria-label="Shared projects" className="space-y-3">
        <h2 className="text-sm font-semibold">Shared projects</h2>
        {projects.length === 0 && <Card className="p-5 text-sm text-fg-muted">No shared projects yet.</Card>}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((entry) => {
            const href = `/team/projects/${encodeURIComponent(entry.id)}`
            return (
              <ProjectCard key={entry.id} title={entry.name} href={href} subtitle={`Created by ${entry.createdBy}`}
                description={entry.description} done={entry.doneCount} total={entry.taskCount}
                onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) navigate(href) }}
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
    </>
  )
}

export function TeamProjectSummary({ project, tasks, openTask, blockedCount }: {
  project: TeamProject
  tasks: Task[]
  blockedCount: number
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
      progressPanel={<ProjectProgressPanel done={project.doneCount} total={project.taskCount}
        targetDate={project.targetDate} details={[{ label: 'Created by', value: project.createdBy }]} />}
      rows={open.slice(0, 6).map((task) => (
        <TaskRow key={task.id}>
          <TaskCompletion status={task.status} />
          <span className="text-[11px] text-fg-subtle">{task.key}</span>
          <TaskTitle title={task.title} done={false} onOpen={() => openTask(task)} />
          {task.dueDate && <span className="text-[11px] text-fg-muted">{task.dueDate}</span>}
        </TaskRow>
      ))}
    />
  )
}
