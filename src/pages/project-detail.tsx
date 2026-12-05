/**======> Reference By Comment <======
 * ===> 01 - Project Detail Page
 */

import { Archive, ArchiveRestore, ArrowLeft, Copy, ListTodo, Pencil, Plus } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { ActivityTimeline } from '@/components/activity/activity-timeline'
import { ProjectCopyDialog } from '@/components/projects/project-copy-dialog'
import { ProjectDialog } from '@/components/projects/project-dialog'
import { Button, Card, EmptyState, PageHeader } from '@/components/ui'
import { PROJECT_STATUS_META } from '@/lib/meta'
import { RichContent, isHtml } from '@/lib/rich-text'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'
import { ProjectSectionNav } from '@/components/projects/project-section-nav'
import { ProjectMilestones } from '@/components/projects/project-milestones'
import { ProjectStats } from '@/components/projects/project-overview-panels'
import { ProjectOverview } from '@/components/projects/project-overview'
import { PersonalIssuesView } from '@/components/issues/personal-issues-view'
import { ProjectDocuments } from '@/components/projects/project-records'
import { ProjectTimePanel } from '@/components/tasks/time-tracker'

//=====> Project Detail Page <=====//

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'issues', label: 'Issues' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'documents', label: 'Documents' },
  { id: 'time', label: 'Time' },
  { id: 'history', label: 'Activity' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function ProjectDetailPage() {
  //===> Read Route State <===//
  const { projectId = '' } = useParams()
  const { state, updateProject } = useApp()
  const { openIssueDialog } = useUI()
  const [searchParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [copying, setCopying] = useState(false)

  //===> Resolve Project <===//
  const project = state.projects.find((candidate) => candidate.id === projectId)

  //===> Guard Clause: Unknown Project <===//
  if (!project) {
    return (
      <Card>
        <EmptyState
          icon={<ListTodo className="size-4" />}
          title="Project not found"
          description="It may have been removed, or the link points at an old project."
          action={
            <Link
              to="/projects"
              className="text-[12px] font-medium text-accent underline decoration-accent/30 underline-offset-2"
            >
              Back to projects
            </Link>
          }
        />
      </Card>
    )
  }

  //===> Resolve Active Tab <===//
  const requested = searchParams.get('tab')
  const tab = TABS.some((entry) => entry.id === requested) ? (requested as TabId) : 'overview'
  const archived = project.status === 'done'

  //===> Render Page <===//
  return (
    <div className="material-stack animate-fade-in">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-[11.5px] text-fg-subtle transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-3.5 rtl:rotate-180" />
        Projects
      </Link>

      <PageHeader
        eyebrow={`${project.key} · ${PROJECT_STATUS_META[project.status].label}`}
        title={project.name}
        description={isHtml(project.description) ? undefined : project.description || 'No description yet.'}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" />
              Edit
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                updateProject(project.id, { status: archived ? 'active' : 'done' })
              }
            >
              {archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
              {archived ? 'Restore' : 'Archive'}
            </Button>
            <Button variant="secondary" onClick={() => setCopying(true)}>
              <Copy className="size-3.5" />
              Copy to Team
            </Button>
            {tab !== 'issues' && <Button variant="primary" onClick={() => openIssueDialog({ projectId: project.id })}>
              <Plus className="size-3.5" />
              New issue
            </Button>}
          </>
        }
      />

      {isHtml(project.description) ? (
        <div className="px-1">
          <RichContent
            content={project.description}
            className="text-[12.5px] leading-6 text-fg-muted"
          />
        </div>
      ) : null}
      {tab !== 'milestones' && <ProjectStats tasks={state.issues.filter(({ projectId }) => projectId === project.id)} />}
      <ProjectSectionNav sections={TABS} current={tab} href={(id) => `/projects/${project.id}?tab=${id}`} />

      {tab === 'overview' ? <ProjectOverview projectId={project.id} /> : null}
      {tab === 'issues' ? <PersonalIssuesView key={project.id} projectId={project.id} /> : null}
      {tab === 'milestones' ? <ProjectMilestones key={project.id} projectId={project.id} /> : null}
      {tab === 'documents' ? <ProjectDocuments projectId={project.id} /> : null}
      {tab === 'time' ? <ProjectTimePanel projectId={project.id} /> : null}

      {tab === 'history' ? (
        <Card>
          <div className="px-4 py-2">
            <ActivityTimeline
              key={project.id}
              entries={state.history.filter((entry) => entry.projectIds.includes(project.id))}
              showSubject
            />
          </div>
        </Card>
      ) : null}

      {copying && <ProjectCopyDialog project={project} state={state} onClose={() => setCopying(false)} />}
      <ProjectDialog open={editing} project={project} onClose={() => setEditing(false)} />
    </div>
  )
}
