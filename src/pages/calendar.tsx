/**======> Reference By Comment <======
 * ===> 01 - Personal Calendar
 */

import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { WorkspaceCalendar } from '@/components/calendar/workspace-calendar'
import type { CalendarEntry } from '@/lib/calendar'
import { PROJECT_COLORS, STATUS_META } from '@/lib/meta'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'

export default function CalendarPage() {
  const { state } = useApp()
  const { openIssueDialog } = useUI()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const project = searchParams.get('project') ?? ''
  const projects = useMemo(() => state.projects.map((entry) => ({
    id: entry.id, name: entry.name, color: PROJECT_COLORS[entry.color].hex,
  })), [state.projects])
  const entries = useMemo<CalendarEntry[]>(() => [
    ...state.issues.map((issue): CalendarEntry => {
      const extra = state.issueExtras[issue.id]
      const customStatus = state.workflowStatuses?.find((status) => status.id === extra?.workflowStatusId && status.role === issue.status)
      return {
        id: issue.id, kind: 'issue', title: issue.title, date: issue.dueDate, projectId: issue.projectId,
        status: customStatus?.label ?? STATUS_META[issue.status].label, completed: issue.status === 'done',
        key: issue.key, labels: issue.labels, checklist: extra?.checklist,
      }
    }),
    ...state.milestones.map((entry): CalendarEntry => ({
      id: `milestone:${entry.id}`, kind: 'milestone', title: entry.title, date: entry.dueDate,
      projectId: entry.projectId, status: entry.status === 'done' ? 'Complete' : 'Milestone', completed: entry.status === 'done',
    })),
    ...state.projects.map((entry): CalendarEntry => ({
      id: `target:${entry.id}`, kind: 'target', title: entry.name, date: entry.targetDate,
      projectId: entry.id, status: 'Project target', completed: entry.status === 'done',
    })),
  ], [state.issues, state.issueExtras, state.milestones, state.projects, state.workflowStatuses])

  return (
    <WorkspaceCalendar key={project} initialProject={project} entries={entries} projects={projects}
      onCreate={(dueDate, projectId) => openIssueDialog({ dueDate, projectId })}
      onOpen={(entry) => {
        if (entry.kind === 'issue') openIssueDialog({ issueId: entry.id })
        else if (entry.projectId) navigate(`/projects/${encodeURIComponent(entry.projectId)}?tab=${entry.kind === 'milestone' ? 'milestones' : 'overview'}`)
      }} />
  )
}
