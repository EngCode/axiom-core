/**======> Reference By Comment <======
 * ===> 01 - Imports & Dashboard Data
 * ===> 02 - Dashboard Page
 */

import { useState, type FormEvent, type PointerEvent } from 'react'
import { Activity, CalendarClock, CircleCheck, CircleDashed, FileText, Layers, ListTodo, NotebookPen, Pin, Plus, Wrench } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { CompletionWidget, DashboardBrief, DashboardMetric, DashboardResourceWidget, DeadlineWidget, WidgetIcon, WidgetLink } from '@/components/dashboard/dashboard-widgets'
import { DashboardSchedule } from '@/components/dashboard/dashboard-schedule'
import { IssueRow } from '@/components/issues/issue-row'
import { ProjectDot } from '@/components/issues/issue-bits'
import { Button, Card, CardHeader, EmptyState, Input, Progress } from '@/components/ui'
import { completionSeries, focusIssues, getStats, projectProgress, sortNotes } from '@/lib/derive'
import { PROJECT_COLORS, STATUS_META, STATUS_ORDER } from '@/lib/meta'
import { projectIssuesPath } from '@/lib/personal/issues-route'
import { useApp } from '@/lib/store'
import { categoryLabel, TOOLS } from '@/lib/tools/tools'
import type { Issue } from '@/lib/types'
import { useUI } from '@/lib/ui'
import { addDaysISO, daysFromToday, formatRelative, greeting, localISODate, pluralize, truncate } from '@/lib/utils'

//=====> Dashboard Data <=====//

const ACTIVITY_ICONS = { issue: ListTodo, note: NotebookPen, project: Layers }
const DASHBOARD_CARD = '.material-panel, .dashboard-note'
const TOOL_LINKS = TOOLS.map(({ id, name, category, icon }) => ({ to: `/tools/${id}`, name, detail: categoryLabel(category), icon }))

function trackCardLight(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
  const card = event.target.closest<HTMLElement>(DASHBOARD_CARD)
  if (!card || !event.currentTarget.contains(card)) return
  const { left, top } = card.getBoundingClientRect()
  card.style.setProperty('--card-light-x', `${event.clientX - left}px`)
  card.style.setProperty('--card-light-y', `${event.clientY - top}px`)
  card.dataset.lit = ''
}

function clearCardLight(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
  const card = event.target.closest<HTMLElement>(DASHBOARD_CARD)
  if (!card || (event.relatedTarget instanceof Node && card.contains(event.relatedTarget))) return
  delete card.dataset.lit
}

function isUpcoming(issue: Issue): issue is Issue & { dueDate: string } {
  if (issue.status === 'done' || !issue.dueDate) return false
  const offset = daysFromToday(issue.dueDate)
  return offset > 0 && offset <= 7
}

//=====> Dashboard Page <=====//

export default function DashboardPage() {
  const { state, addIssue } = useApp()
  const { openIssueDialog } = useUI()
  const navigate = useNavigate()
  const [draft, setDraft] = useState('')
  const [quickAdded, setQuickAdded] = useState(false)
  const issues = state.issues
  const stats = getStats(issues)
  const focus = focusIssues(issues, 6)
  const activeProjects = state.projects.filter((project) => project.status === 'active')
    .map((project) => ({ project, progress: projectProgress(project.id, issues) }))
  const projectNames = new Map(state.projects.map(({ id, name }) => [id, name]))
  const recentNotes = sortNotes(state.notes).slice(0, 4)
  const recentDocuments = [...state.documents].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5)
  const upcoming = issues.filter(isUpcoming).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 4)
  const statusCounts = STATUS_ORDER.map((status) => ({ status, count: issues.filter((issue) => issue.status === status).length }))
  const donePercent = stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100)
  const today = localISODate()
  const series = completionSeries(issues)
  const completed = series.reduce((total, day) => total + day.count, 0)
  const createdDays = issues.map((issue) => localISODate(new Date(issue.createdAt)))
  const createdSeries = series.map((day) => createdDays.filter((date) => date === day.date).length)
  const dueSeries = Array.from({ length: 8 }, (_, offset) =>
    issues.filter((issue) => issue.status !== 'done' && issue.dueDate === addDaysISO(offset)).length)

  function openIssue(issueId: string) {
    openIssueDialog({ issueId })
  }

  function statusLabel(issue: Issue) {
    const id = state.issueExtras[issue.id]?.workflowStatusId
    return state.workflowStatuses?.find((status) => status.id === id && status.role === issue.status)?.label ?? STATUS_META[issue.status].label
  }

  function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = draft.trim()
    if (!title) return
    addIssue({ title, status: 'todo', priority: 'medium', dueDate: today })
    setDraft('')
    setQuickAdded(true)
  }

  return (
    <div className="dashboard animate-fade-in space-y-4" onPointerMove={trackCardLight} onPointerOut={clearCardLight}>
      <DashboardBrief title={`${greeting()}, ${state.identity.ownerName}`} date={today} stats={stats} actions={
        <>
          <Button variant="primary" onClick={() => openIssueDialog()}><Plus aria-hidden="true" className="size-4" /> New issue</Button>
          <Button onClick={() => navigate('/notes?new=1')}><NotebookPen aria-hidden="true" className="size-4" /> New note</Button>
        </>
      } />

      <section aria-label="Workspace metrics" className="dashboard-metrics grid gap-3 sm:grid-cols-2">
        <DashboardMetric label="Open tasks" value={stats.open} caption={`${stats.inProgress} in progress`} icon={CircleDashed} to="/issues"
          kind="tasks" series={createdSeries} chartLabel="Tasks created by day" />
        <DashboardMetric label="Due this week" value={stats.dueThisWeek} caption={`${stats.dueToday} today · ${stats.overdue} overdue`} icon={CalendarClock} to="/calendar"
          kind="dates" series={dueSeries} chartLabel="Open tasks due by day" />
        <DashboardMetric label="Completed" value={completed} caption="Last 7 days" icon={CircleCheck} to="/issues"
          kind="done" series={series.map((day) => day.count)} chartLabel="Completions by day" />
        <DashboardMetric label="Active projects" value={activeProjects.length} caption={pluralize(state.notes.length, 'note') + ' written'} icon={Layers} to="/projects"
          kind="projects" series={activeProjects.slice(0, 8).map(({ progress }) => progress.open)} chartLabel="Open tasks by active project" />
      </section>

      <div className="grid gap-4 min-[1180px]:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)]">
        <Card aria-label="Focus queue" className="min-w-0">
          <CardHeader title="Focus queue" hint={pluralize(focus.length, 'task')} icon={<WidgetIcon icon={ListTodo} />} action={<WidgetLink to="/issues">All issues</WidgetLink>} />
          <form onSubmit={handleQuickAdd} className="flex items-center gap-2 px-4 pb-3">
            <div className="relative min-w-0 flex-1">
              <Plus aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
              <Input
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value)
                  setQuickAdded(false)
                }}
                placeholder="Add a task for today…"
                aria-label="Add a task for today"
                className="ps-9"
              />
            </div>
            <Button type="submit" variant="secondary" disabled={!draft.trim()}>Add</Button>
          </form>
          <p role="status" className={quickAdded ? 'px-4 pb-2 text-[11px] text-fg-muted' : 'sr-only'}>
            {quickAdded ? 'Added to today’s tasks.' : ''}
          </p>
          {focus.length > 0 ? (
            <div className="dashboard-inset mx-3 mb-3 divide-y divide-line/60 rounded-control border border-line">
              {focus.map((issue) => <IssueRow key={issue.id} issue={issue} />)}
            </div>
          ) : (
            <EmptyState
              icon={<CircleCheck aria-hidden="true" className="size-4" />}
              title="Nothing in your focus queue"
              description="Add a task when you’re ready to plan your next step."
            />
          )}
        </Card>
        <DeadlineWidget items={upcoming} projectNames={projectNames} openIssue={openIssue} />
      </div>

      <section aria-label="Recent notes" className="min-w-0">
        <CardHeader title="Recent notes" icon={<WidgetIcon icon={NotebookPen} />} action={<WidgetLink to="/notes">All notes</WidgetLink>} />
        {recentNotes.length > 0 ? (
          <div className="dashboard-notes-grid grid gap-3 sm:grid-cols-2">
            {recentNotes.map((note) => (
              <Link key={note.id} to={`/notes?note=${encodeURIComponent(note.id)}`} className="dashboard-note dashboard-widget-link flex min-w-0 flex-col rounded-card border p-4">
                <span className="dashboard-note-icon" aria-hidden="true">{note.pinned ? <Pin /> : <NotebookPen />}</span>
                <time dateTime={note.updatedAt} className="pe-8 text-[11px] font-medium">{formatRelative(note.updatedAt)}</time>
                <h3 className="mt-2 line-clamp-2 pe-5 text-base leading-tight font-semibold">{note.title || 'Untitled note'}</h3>
                <p className="mt-auto line-clamp-2 pt-3 text-xs leading-relaxed">{truncate(note.content, 110) || 'Empty note'}</p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<NotebookPen aria-hidden="true" className="size-4" />}
            title="No notes yet"
            description="Keep ideas and project context close to the work."
            action={<Button size="sm" onClick={() => navigate('/notes?new=1')}>Write a note</Button>}
          />
        )}
      </section>

      <DashboardSchedule issues={issues} today={today} statusLabel={statusLabel} openIssue={openIssue} />

      <div className="dashboard-progress-row grid gap-4">
        <CompletionWidget series={series} donePercent={donePercent} buckets={statusCounts} />
        <Card aria-label="Project progress" className="min-w-0">
          <CardHeader title="Project progress" icon={<WidgetIcon icon={Layers} />} action={<WidgetLink to="/projects">Projects</WidgetLink>} />
          {activeProjects.length === 0 ? (
            <p className="px-4 pb-4 text-[12px] text-fg-muted">No active projects yet.</p>
          ) : (
            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2">
              {activeProjects.map(({ project, progress }) => {
                return (
                  <li key={project.id} className="min-w-0">
                    <Link to={projectIssuesPath(project.id)} className="dashboard-inset dashboard-widget-link block rounded-control border border-line p-3">
                      <div className="flex items-center gap-2">
                        <ProjectDot project={project} />
                        <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-fg">{project.name}</span>
                        <span className="shrink-0 text-[11px] font-medium text-fg tabular-nums">{progress.percent}%</span>
                      </div>
                      <Progress value={progress.percent} className="mt-2 h-1.5" color={PROJECT_COLORS[project.color].hex} />
                      <p className="mt-1.5 text-[10px] text-fg-subtle tabular-nums">{progress.done} of {progress.total} done</p>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="dashboard-resource-row grid gap-4">
        <Card aria-label="Recent activity" className="min-w-0">
          <CardHeader title="Activity" icon={<WidgetIcon icon={Activity} />} />
          {state.activity.length > 0 ? (
            <ul className="mx-4 mb-4 divide-y divide-line/60">
              {state.activity.slice(0, 6).map((entry) => {
                const Icon = ACTIVITY_ICONS[entry.kind] ?? Activity
                return (
                  <li key={entry.id} className="flex items-start gap-2.5 py-2">
                    <span className="dashboard-inset grid size-7 shrink-0 place-items-center rounded-control border border-line text-fg-subtle">
                      <Icon aria-hidden="true" className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="break-words text-[12px] leading-5 text-fg">{entry.message}</p>
                      <time dateTime={entry.at} className="text-[10px] text-fg-subtle">{formatRelative(entry.at)}</time>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-4 pb-4 text-[12px] text-fg-muted">Workspace activity will appear here.</p>
          )}
        </Card>
        <DashboardResourceWidget title="Recent documents" icon={FileText} to="/documents" empty="No documents yet."
          items={recentDocuments.map((document) => ({
            to: `/documents?doc=${encodeURIComponent(document.id)}`,
            name: document.title || 'Untitled document',
            detail: formatRelative(document.updatedAt),
            icon: FileText,
          }))} />
        <DashboardResourceWidget title="Tools" icon={Wrench} to="/tools" items={TOOL_LINKS} />
      </div>
    </div>
  )
}
