/**======> Reference By Comment <======
 * ===> 01 - Personal Project Overview
 */

import { FileText, Flag, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BlockedTasksLink, ProjectOverviewPanels, ProjectProgressPanel } from './project-overview-panels'
import { IssueRow } from '@/components/issues/issue-row'
import { ActivityTimeline } from '@/components/activity/activity-timeline'
import { TaskTriage } from '@/components/tasks/task-triage'
import { Button, Card, CardHeader } from '@/components/ui'
import { projectProgress } from '@/lib/derive'
import { PROJECT_COLORS, PROJECT_STATUS_META, STATUS_META } from '@/lib/meta'
import { isBlockedTask } from '@/lib/task-triage'
import { personalWorkflowStatuses } from '@/lib/personal/workflow-order'
import { projectIssuesPath } from '@/lib/personal/issues-route'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'
import { formatCurrency, formatDate } from '@/lib/utils'

//=====> Personal Project Overview <=====//

export function ProjectOverview({ projectId }: { projectId: string }) {
  //===> Read Project Data <===//
  const { state } = useApp()
  const { openIssueDialog } = useUI()
  const project = state.projects.find((candidate) => candidate.id === projectId)
  if (!project) return null

  const issues = state.issues.filter((issue) => issue.projectId === projectId)
  const open = issues
    .filter((issue) => issue.status !== 'done')
    .sort((left, right) => (left.dueDate ?? '9999').localeCompare(right.dueDate ?? '9999'))
  const workflow = new Map(personalWorkflowStatuses(state).map(({ id, label }) => [id, label]))
  const statusLabel = (task: (typeof open)[number]) =>
    workflow.get(state.issueExtras[task.id]?.workflowStatusId ?? task.status) ?? STATUS_META[task.status].label
  const blockedCount = open.filter((task) => isBlockedTask(task.status, statusLabel(task), task.labels)).length
  const previewIssues = open.slice(0, 6)
  const progress = projectProgress(projectId, state.issues)
  const projectNotes = state.notes.filter((note) => note.projectId === projectId)
  const projectMilestones = state.milestones.filter((milestone) => milestone.projectId === projectId)
  const nextMilestone = projectMilestones
    .filter((milestone) => milestone.status !== 'done')
    .sort((left, right) => (left.dueDate ?? '9999').localeCompare(right.dueDate ?? '9999'))[0]
  const projectDocuments = state.documents.filter((document) => document.projectId === projectId)
  const hex = PROJECT_COLORS[project.color].hex

  //===> Render Overview <===//
  return (
    <ProjectOverviewPanels
      openCount={open.length}
      taskName="issue"
      taskAction={<div className="flex items-center gap-2">
        <BlockedTasksLink count={blockedCount} to={projectIssuesPath(projectId, new URLSearchParams({ signal: 'blocked' }))} />
        <Link to={`/projects/${projectId}?tab=issues`}
          className="text-[11px] text-fg-subtle transition-colors hover:text-fg">All issues</Link>
      </div>}
      emptyAction={<Button size="sm" variant="secondary" onClick={() => openIssueDialog({ projectId })}>
        <Plus className="size-3.5" /> New issue
      </Button>}
      rows={<TaskTriage key={projectId} tasks={previewIssues.map((task) => ({ ...task, statusLabel: statusLabel(task) }))}
        renderList={(selection) => <div className="divide-y divide-line/60">
          {previewIssues.map((issue) => <IssueRow key={issue.id} issue={issue} showProject={false} selection={selection(issue.id)} />)}
        </div>}
        renderActivity={(id) => <ActivityTimeline entries={state.history.filter((entry) => entry.taskId === id)} />}
        onOpen={(id) => openIssueDialog({ issueId: id })} />}
      progressPanel={<ProjectProgressPanel done={progress.done} total={progress.total} color={hex}
        statusLabel={PROJECT_STATUS_META[project.status].label} targetDate={project.targetDate}
        details={[
          { label: 'Created', value: formatDate(project.createdAt, 'long') },
          { label: 'Notes', value: projectNotes.length },
          { label: 'Estimated', value: formatCurrency(project.estimatedCost, project.currency) },
          { label: 'Actual', value: formatCurrency(project.actualCost, project.currency) },
        ]} />}
      extra={<>
        <Card>
          <CardHeader
            title="Milestones"
            hint={`${projectMilestones.filter((milestone) => milestone.status === 'done').length}/${projectMilestones.length}`}
          />
          <div className="px-4 pb-4 text-[11.5px] leading-5 text-fg-muted">
            <p className="flex items-start gap-2">
              <Flag className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" />
              {nextMilestone
                ? `${nextMilestone.title}${nextMilestone.dueDate ? ` · ${formatDate(nextMilestone.dueDate, 'long')}` : ''}`
                : 'No open milestone. Add one to group the next phase.'}
            </p>
            <Link
              to={`/projects/${projectId}?tab=milestones`}
              className="mt-2 inline-block text-[11px] text-accent underline decoration-accent/30 underline-offset-2"
            >
              Manage milestones
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="Documents" hint={`${projectDocuments.length}`} />
          <div className="px-4 pb-4 text-[11.5px] leading-5 text-fg-muted">
            <p className="flex items-start gap-2">
              <FileText className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" />
              {projectDocuments[0]?.title ?? 'Briefs, specs and decision records for this project.'}
            </p>
            <Link
              to={`/projects/${projectId}?tab=documents`}
              className="mt-2 inline-block text-[11px] text-accent underline decoration-accent/30 underline-offset-2"
            >
              Open documents
            </Link>
          </div>
        </Card>
      </>}
    />
  )
}
