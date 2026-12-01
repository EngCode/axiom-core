/**======> Reference By Comment <======
 * ===> 01 - Personal Project Overview
 */

import { CheckCircle2, FileText, Flag, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { IssueRow } from '@/components/issues/issue-row'
import { Button, Card, CardHeader, EmptyState, Progress } from '@/components/ui'
import { projectProgress } from '@/lib/derive'
import { PROJECT_COLORS, PROJECT_STATUS_META } from '@/lib/meta'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'
import { formatDate, localISODate, pluralize } from '@/lib/utils'

//=====> Personal Project Overview <=====//

export function ProjectStats({ projectId }: { projectId: string }) {
  //===> Read Issues & Progress <===//
  const { state } = useApp()
  const issues = state.issues.filter((issue) => issue.projectId === projectId)
  const progress = projectProgress(projectId, state.issues)
  const open = issues.filter((issue) => issue.status !== 'done')
  const inProgress = issues.filter((issue) => issue.status === 'in_progress')
  const today = localISODate()
  const overdue = open.filter((issue) => issue.dueDate && issue.dueDate < today)

  const stats = [
    { label: 'Open', value: open.length, hint: `${progress.total} total` },
    { label: 'In progress', value: inProgress.length, hint: 'being worked on' },
    { label: 'Done', value: progress.done, hint: `${progress.percent}% complete` },
    { label: 'Overdue', value: overdue.length, hint: overdue.length ? 'needs attention' : 'nothing late' },
  ]

  //===> Render Stats <===//
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.label} className="p-3.5">
          <p className="text-[10px] font-medium tracking-[0.14em] text-fg-subtle uppercase">
            {stat.label}
          </p>
          <p className="mt-1 text-[20px] leading-none font-semibold tracking-[-0.02em] text-fg tabular-nums">
            {stat.value}
          </p>
          <p className="mt-1 text-[10.5px] text-fg-subtle">{stat.hint}</p>
        </Card>
      ))}
    </div>
  )
}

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
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-hidden">
        <CardHeader
          title="Open issues"
          hint={`${open.length} ${pluralize(open.length, 'issue')}`}
          action={
            <Link
              to={`/projects/${projectId}?tab=issues`}
              className="text-[11px] text-fg-subtle transition-colors hover:text-fg"
            >
              All issues
            </Link>
          }
        />
        {open.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="size-4" />}
            title="Nothing open"
            description="Every issue in this project is complete."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openIssueDialog({ projectId })}
              >
                <Plus className="size-3.5" />
                New issue
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-line/60 border-t border-line">
            {open.slice(0, 6).map((issue) => (
              <IssueRow key={issue.id} issue={issue} showProject={false} />
            ))}
          </div>
        )}
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Progress" hint={PROJECT_STATUS_META[project.status].label} />
          <div className="space-y-3 px-4 pb-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[24px] leading-none font-semibold tracking-[-0.02em] text-fg tabular-nums">
                {progress.percent}%
              </span>
              <span className="text-[10.5px] text-fg-subtle">
                {progress.done}/{progress.total} done
              </span>
            </div>
            <Progress value={progress.percent} color={hex} />
            <dl className="space-y-1.5 text-[11.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-fg-subtle">Target</dt>
                <dd className="text-fg-muted">
                  {project.targetDate ? formatDate(project.targetDate, 'long') : 'No date'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-fg-subtle">Created</dt>
                <dd className="text-fg-muted">{formatDate(project.createdAt, 'long')}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-fg-subtle">Notes</dt>
                <dd className="text-fg-muted">{projectNotes.length}</dd>
              </div>
            </dl>
          </div>
        </Card>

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
      </div>
    </div>
  )
}
