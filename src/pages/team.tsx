/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Team Workspace Page
 */

//=====> Imports & Types <=====//

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, LogOut, Plus, Users } from 'lucide-react'

import { ProjectStats } from '@/components/projects/project-overview-panels'
import { ProjectSectionNav } from '@/components/projects/project-section-nav'
import { AppShell } from '@/components/app-shell'
import { WorkspaceCalendar } from '@/components/calendar/workspace-calendar'
import type { CalendarEntry } from '@/lib/calendar'
import { TeamInvitations, TeamInviteClaim } from '@/components/team/team-invitations'
import { TeamSignInDialog } from '@/components/team/team-sign-in-dialog'
import { TeamMembersDialog } from '@/components/team/team-members-dialog'
import { TeamProjectDialog } from '@/components/team/team-project-dialog'
import { WorkflowStatusDialog } from '@/components/tasks/workflow-status-dialog'
import { TeamTaskDialog } from '@/components/team/team-task-dialog'
import { TeamMilestones } from '@/components/team/team-milestones'
import { TeamActivityPanel } from '@/components/team/team-activity'
import { TeamProjectOverview, TeamProjectSummary } from '@/components/team/team-project-overview'
import { TeamWriting } from '@/components/team/team-writing'
import { TaskTriage } from '@/components/tasks/task-triage'
import { isBlockedTask } from '@/lib/task-triage'
import { PROJECT_STATUS_META, STATUS_META } from '@/lib/meta'
import { TeamTaskFilters, TeamTaskView } from '@/components/team/team-task-view'
import { Button, Card, PageHeader, Select } from '@/components/ui'
import { Link, useLocation, useMatch, useNavigate, useSearchParams } from 'react-router-dom'
import { type TaskBoardSort } from '@/lib/derive'
import { sanitizeSharedRichText } from '@/lib/rich-text'
import { formatDate } from '@/lib/utils'
import { isTauri } from '@/lib/tauri'

import { ROLES, TEAM_STATUS_ORDER, teamColumnId, teamColumns } from '@/lib/team/team-workflow'
import { type Task, type TaskStatus, type SavedViewFilters, type TeamProject } from '@/lib/team/team-api'
import { useTeamSession } from '@/lib/team/team-session'
import { useTeamWorkspace, type TeamTaskDraft } from '@/lib/team/use-team-workspace'

//=====> Team Workspace Page <=====//

const PROJECT_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'activity', label: 'Activity' },
]

export default function TeamPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const invitation = new URLSearchParams(location.hash.slice(1)).get('invite')
  const projectRoute = useMatch('/team/projects/:projectId')
  const projectId = projectRoute?.params.projectId ?? ''
  const taskView = /^\/team\/tasks\/?$/.test(location.pathname)
  const calendarView = /^\/team\/calendar\/?$/.test(location.pathname)
  const writingView = /^\/team\/(notes|documents)\/?$/.exec(location.pathname)?.[1]
  const writingKind = writingView === 'notes' || writingView === 'documents' ? writingView : null
  const projectOverview = !projectId && !taskView && !calendarView && !writingKind
  const writingTitle = writingKind === 'notes' ? 'Notes' : 'Documents'
  const legacyProjectId = location.pathname === '/team' ? searchParams.get('project') : null
  const requestedSection = searchParams.get('tab')
  const section = PROJECT_SECTIONS.find(({ id }) => id === requestedSection)?.id ?? 'tasks'
  const triageView = searchParams.get('view') === 'triage'
  const boardView = !!projectId && !triageView && searchParams.get('view') !== 'list'
  const blockedOnly = searchParams.get('signal') === 'blocked'
  const [taskQuery, setTaskQuery] = useState('')
  const [boardSort, setBoardSort] = useState<TaskBoardSort>('task-order')
  const [taskFilter, setTaskFilter] = useState('all')
  const [manageStatuses, setManageStatuses] = useState(false)
  const [projectFilter, setProjectFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [savedViewId, setSavedViewId] = useState('')
  const [signInOpen, setSignInOpen] = useState(true)
  const signInAction = useRef<HTMLDivElement>(null)
  const [projectDialog, setProjectDialog] = useState<'new' | 'edit' | null>(null)
  const [taskDraft, setTaskDraft] = useState<TeamTaskDraft | null>(null)
  const [membersOpen, setMembersOpen] = useState(false)
  const auth = useTeamSession()
  const team = useTeamWorkspace({ projectId, taskIndex: taskView || calendarView || !!writingKind, calendar: calendarView })
  const { session, restoring, workspace, data, error, refreshError, clearError, accessLost, saveView, deleteView } = team
  const pending = team.pending || auth.authPending
  const project = data?.projects.find((entry) => entry.id === projectId)
  const currentProjects = data?.projects.filter(({ status }) => status !== 'done') ?? []
  const canWrite = !!data && data.role !== 'viewer'
  const projectTasksActive = section === 'tasks'
  const boardReady = !!project && data?.taskProjectId === project.id

  const columns = teamColumns(data)
  const columnsById = new Map(columns.map(({ id, label }) => [id, label]))
  const labelOf = (task: Task) => columnsById.get(teamColumnId(task)) ?? STATUS_META[task.status].label
  const tasksById = new Map(data?.tasks.map((task) => [task.id, task]))
  function blockerKeys(task: Task) {
    if (task.status === 'done') return []
    return (task.blockedBy ?? []).flatMap((id) => {
      const blocker = tasksById.get(id)
      return blocker && blocker.status !== 'done' ? [blocker.key] : []
    })
  }
  const blocked = (task: Task) => blockerKeys(task).length > 0 || isBlockedTask(task.status, labelOf(task), task.labels)
  const activeFilter = columns.some(({ id }) => id === taskFilter) ? taskFilter : 'all'
  const workspaceTasksReady = taskView && data?.taskScope === 'workspace'
  const taskList = (boardReady || workspaceTasksReady ? data?.tasks ?? [] : []).filter((task) =>
    (!blockedOnly || blocked(task)) &&
    (activeFilter === 'all' || teamColumnId(task) === activeFilter) &&
    (!taskView || projectFilter === 'all' || task.projectId === projectFilter) &&
    (priorityFilter === 'all' || (task.priority ?? 'none') === priorityFilter) &&
    [task.key, task.title].some((value) => value?.toLowerCase().includes(taskQuery.trim().toLowerCase()))
  )

  useEffect(() => {
    if (legacyProjectId) navigate(`/team/projects/${encodeURIComponent(legacyProjectId)}`, { replace: true })
  }, [legacyProjectId, navigate])

  useEffect(() => {
    setTaskDraft(null)
    setProjectDialog(null)
    setTaskFilter('all')
    setProjectFilter('all')
    setPriorityFilter('all')
    setSavedViewId('')
    setTaskQuery('')
    clearError()
  }, [location.pathname, clearError])

  useEffect(() => {
    if (!blockedOnly) return
    setTaskFilter('all')
    setTaskQuery('')
  }, [blockedOnly])

  useEffect(() => {
    if (!accessLost) return
    setTaskDraft(null)
    setProjectDialog(null)
    setMembersOpen(false)
  }, [accessLost])

  async function signOut() {
    await auth.signOut()
    setSignInOpen(false)
    setTaskDraft(null)
    setProjectDialog(null)
    setMembersOpen(false)
    navigate('/team', { replace: true })
  }

  function openProject(id: string) {
    setTaskDraft(null)
    clearError()
    navigate(id ? `/team/projects/${encodeURIComponent(id)}` : '/team')
  }

  function openTask(task?: Task, status: TaskStatus = 'todo', fromProject?: string, workflowStatusId?: string | null, dueDate?: string) {
    clearError()
    setTaskDraft(task
      ? { ...task, sourceProjectId: task.projectId, description: sanitizeSharedRichText(task.description ?? ''), priority: task.priority ?? 'none', dueDate: task.dueDate ?? null }
      : { projectId: fromProject ?? project?.id ?? (projectFilter !== 'all' ? projectFilter : currentProjects[0]?.id ?? ''), title: '', description: '', priority: 'none', dueDate: dueDate ?? null, status, workflowStatusId, assigneeId: null, labels: [] })
  }

  function deleteProject(entry: TeamProject) {
    if (!window.confirm(`Permanently delete ${entry.name}, its tasks, milestones and saved views? Shared notes and documents will be kept.`)) return
    void team.deleteProject(entry)
  }

  function moveTask(task: Task, status: TaskStatus, workflowStatusId?: string | null) {
    if (!canWrite || pending) return
    const { id, projectId, title, assigneeId, revision, description, priority, dueDate, labels } = task
    void team.saveTask({ id, projectId, title, assigneeId, revision, description, priority, dueDate, labels, status, workflowStatusId })
  }

  function changeView(view: 'board' | 'list' | 'triage') {
    const params = new URLSearchParams(searchParams)
    if (view === 'board') params.delete('view')
    else params.set('view', view)
    setSearchParams(params)
  }

  const viewKind = triageView ? 'triage' : boardView ? 'board' : 'list'

  function saveCurrentView() {
    if (!canWrite) return
    const name = window.prompt('Name this view')?.trim()
    if (!name) return
    const filters: SavedViewFilters = {
      status: activeFilter,
      project: projectFilter,
      query: taskQuery,
      priority: priorityFilter,
      view: viewKind,
      sort: boardSort,
    }
    void saveView(name, filters)
  }

  function applySavedView(id: string) {
    setSavedViewId(id)
    const found = data?.savedViews.find((entry) => entry.id === id)
    if (!found) return
    setTaskFilter(found.filters.status)
    setProjectFilter(found.filters.project)
    setPriorityFilter(found.filters.priority)
    setTaskQuery(found.filters.query)
    setBoardSort(found.filters.sort)
    changeView(found.filters.view)
  }

  function deleteSavedView(id: string) {
    void deleteView(id)
    if (savedViewId === id) setSavedViewId('')
  }

  return (
    <AppShell team={{
      name: workspace?.name ?? 'Team',
      accountName: session?.account.name,
      title: !session ? 'Connect' : project?.name ?? (writingKind ? writingTitle : calendarView ? 'Calendar' : taskView ? 'Tasks' : 'Projects'),
      view: writingKind ?? (projectId ? 'project' : calendarView ? 'calendar' : taskView ? 'tasks' : 'projects'),
      projectId,
      projects: currentProjects,
    }}>
    <div className="material-stack">
      {project && (
        <Button size="sm" variant="ghost" onClick={() => openProject('')}><ArrowLeft className="size-3.5" /> All projects</Button>
      )}
      {!((writingKind || calendarView) && session && workspace && data) ? <PageHeader
        eyebrow={workspace?.name ?? 'Team workspace'}
        title={project?.name ?? (calendarView && session ? 'Calendar' : taskView && session ? 'Tasks' : workspace ? 'Projects' : 'Team workspaces')}
        description={project ? [PROJECT_STATUS_META[project.status].label, project.description || `Created by ${project.createdBy}`, project.targetDate && `Target ${formatDate(project.targetDate, 'long')}`].filter(Boolean).join(' · ') :
          session ? `Signed in as ${session.account.name}${data ? ` · ${ROLES[data.role]}` : ''}` :
          'Connect to your team and work on shared projects.'}
        actions={session && (
          <>
            {data?.role === 'admin' && !writingKind && (
              <Button size="sm" variant="secondary" onClick={() => { clearError(); setManageStatuses(true) }}>
                Manage statuses
              </Button>
            )}
            {data?.role === 'admin' && projectOverview && (
              <Button size="sm" onClick={() => { clearError(); setMembersOpen(true) }}>
                <Users className="size-3.5" /> Members
              </Button>
            )}
            {project && (
              <>
                <Link className="rounded-control px-2 py-1 text-xs text-fg-muted hover:bg-surface-2 hover:text-fg"
                  to={`/team/notes?project=${encodeURIComponent(project.id)}`}>Notes</Link>
                <Link className="rounded-control px-2 py-1 text-xs text-fg-muted hover:bg-surface-2 hover:text-fg"
                  to={`/team/documents?project=${encodeURIComponent(project.id)}`}>Documents</Link>
              </>
            )}
            {canWrite && project && (
              <>
                <Button size="sm" variant="secondary" onClick={() => { clearError(); setProjectDialog('edit') }}>Edit project</Button>
                <Button size="sm" variant="secondary" disabled={pending}
                  onClick={() => void team.setProjectStatus(project, project.status === 'done' ? 'active' : 'done')}>
                  {project.status === 'done' ? 'Restore' : 'Archive'}
                </Button>
              </>
            )}
            {canWrite && (boardReady || projectOverview || (workspaceTasksReady && currentProjects.length > 0)) && (
              <Button size="sm" variant="primary" onClick={() => {
                if (project || taskView) openTask()
                else { clearError(); setProjectDialog('new') }
              }}>
                <Plus className="size-3.5" /> {project || taskView ? 'New task' : 'New project'}
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => void signOut()}>
              <LogOut className="size-3.5" /> Sign out
            </Button>
          </>
        )}
      /> : (
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs text-fg-muted">{session.account.name} · {ROLES[data.role]}</span>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => void signOut()}>
            <LogOut className="size-3.5" /> Sign out
          </Button>
        </div>
      )}
      {restoring ? <p role="status" className="text-sm text-fg-muted">Restoring your session…</p> : !session ? (
        <Card className="flex max-w-lg items-start gap-3 p-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-accent-soft text-accent">
            <Users aria-hidden="true" className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Team access</h2>
            {auth.authError && !signInOpen && <p className="mt-1 text-[12px] text-fg-muted" role="status">{auth.authError}</p>}
            <div ref={signInAction}>
              <Button size="sm" variant="primary" className="mt-2" onClick={() => setSignInOpen(true)}>Sign in to Team</Button>
            </div>
          </div>
          {signInOpen && !invitation && (
            <TeamSignInDialog onClose={() => setSignInOpen(false)} onSignedIn={() => setSignInOpen(false)}
              returnFocus={() => signInAction.current?.querySelector('button')} />
          )}
        </Card>
      ) : (
        <>
          {session.workspaces.length > 1 && (
            <Select className="w-auto" aria-label="Team workspace" value={workspace?.id ?? ''} onValueChange={(selectedValue) => {
              navigate('/team', { replace: true })
              team.selectWorkspace(selectedValue)
            }}>
              {session.workspaces.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </Select>
          )}
          {!workspace && <Card className="p-4 text-sm text-fg-muted">You do not have access to any team workspaces.</Card>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          {refreshError && <p role="status" className="text-sm text-danger">{refreshError}</p>}
          {workspace && !data && !refreshError && <p role="status" className="text-sm text-fg-muted">Loading workspace…</p>}
          {workspace && data?.taskScope === 'workspace' && writingKind && (
            <TeamWriting key={workspace.id + ':' + writingKind} session={session} workspace={workspace}
              kind={writingKind} projectId={searchParams.get('project')} projects={data.projects} tasks={data.tasks} canWrite={canWrite} />
          )}
          {calendarView && data?.taskScope === 'workspace' && (
            <WorkspaceCalendar
              key={workspace?.id + ':' + (searchParams.get('project') ?? '')}
              entries={[
                ...data.tasks.map((task): CalendarEntry => ({
                  id: task.id, title: task.title, date: task.dueDate, kind: 'issue', projectId: task.projectId,
                  key: task.key, status: labelOf(task), completed: task.status === 'done', checklist: task.checklist,
                  assignee: data.people.find(({ id }) => id === task.assigneeId)?.name,
                })),
                ...(data.calendarMilestones ?? []).map((entry): CalendarEntry => ({
                  id: 'milestone:' + entry.id, title: entry.title, date: entry.dueDate,
                  kind: 'milestone', projectId: entry.projectId, status: entry.status === 'done' ? 'Complete' : 'Milestone',
                  completed: entry.status === 'done',
                })),
                ...data.projects.map((entry): CalendarEntry => ({
                  id: `target:${entry.id}`, title: entry.name, date: entry.targetDate,
                  kind: 'target', projectId: entry.id, status: 'Project target',
                })),
              ]}
              projects={data.projects}
              initialProject={searchParams.get('project') ?? undefined}
              createLabel="New task"
              actions={<>
                <span className="px-1 text-[11px] text-fg-muted">{ROLES[data.role]}</span>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => void signOut()}>
                  <LogOut aria-hidden="true" className="size-3.5" /> Sign out
                </Button>
              </>}
              onCreate={canWrite && data.projects.length ? (date, id) => openTask(undefined, 'todo', id, undefined, date) : undefined}
              onOpen={(entry) => {
                if (entry.kind !== 'issue' && entry.projectId) {
                  navigate('/team/projects/' + encodeURIComponent(entry.projectId) + '?tab=' + (entry.kind === 'milestone' ? 'milestones' : 'overview'))
                  return
                }
                const task = data.tasks.find((candidate) => candidate.id === entry.id)
                if (task) openTask(task)
              }}
            />
          )}
          {calendarView && data && data.taskScope !== 'workspace' && !refreshError && (
            <p role="status" className="text-sm text-fg-muted">Loading calendar…</p>
          )}
          {data && projectOverview && (
            <TeamProjectOverview projects={data.projects} canWrite={canWrite} canDelete={data.role === 'admin'} pending={pending}
              onAddTask={(id) => openTask(undefined, 'todo', id)} onStatus={(entry, status) => void team.setProjectStatus(entry, status)}
              onReorder={(entry, beforeId) => void team.reorderProject(entry, beforeId)} onDelete={deleteProject} />
          )}
          {data && ((boardReady && projectTasksActive) || workspaceTasksReady) && (
            <TeamTaskFilters projects={data.projects} columns={columns} boardReady={boardReady} boardView={boardView} triageView={triageView}
              workspaceTasksReady={workspaceTasksReady} taskQuery={taskQuery} taskFilter={activeFilter} projectFilter={projectFilter}
              priorityFilter={priorityFilter} boardSort={boardSort} setTaskQuery={setTaskQuery} setTaskFilter={setTaskFilter}
              setProjectFilter={setProjectFilter} setPriorityFilter={setPriorityFilter} setBoardSort={setBoardSort}
              onViewChange={changeView}
              savedViews={data.savedViews ?? []} savedViewId={savedViewId} canWrite={canWrite}
              onSaveView={saveCurrentView} onApplyView={applySavedView} onDeleteView={deleteSavedView} />
          )}
          {taskView && !workspaceTasksReady && !refreshError && <p role="status" className="text-sm text-fg-muted">Loading team tasks…</p>}
          {data && projectId && !project && <Card className="p-4 text-sm text-fg-muted">This project is unavailable in the selected workspace.</Card>}
          {project && boardReady && data && section !== 'milestones' && <ProjectStats tasks={data.tasks} />}
          {project && (
            <ProjectSectionNav sections={PROJECT_SECTIONS} current={section} href={(id) => {
              const params = new URLSearchParams(searchParams)
              params.set('tab', id)
              return { search: params.toString() }
            }} />
          )}
          {project && boardReady && data && workspace && section === 'overview' && (
            <TeamProjectSummary project={project} tasks={data.tasks} openTask={openTask} blockerKeys={blockerKeys}
              blockedCount={data.tasks.filter(blocked).length} />
          )}
          {project && boardReady && data && workspace && section === 'milestones' && (
            <TeamMilestones key={project.id} session={session} workspaceId={workspace.id}
              projectId={project.id} tasks={data.tasks} canWrite={canWrite} onOpenTask={openTask} />
          )}
          {project && workspace && section === 'activity'  && (
            <Card className="px-4 py-2">
              <TeamActivityPanel key={project.id} session={session} workspaceId={workspace.id} kind="projects" id={project.id} />
            </Card>
          )}
          {project && !boardReady && !refreshError && <p role="status" className="text-sm text-fg-muted">Loading project board…</p>}
          {blockedOnly && ((boardReady && projectTasksActive) || workspaceTasksReady) && (
            <div className="flex items-center gap-2 text-xs text-fg-muted">Blocked tasks
              <Button size="sm" variant="ghost" onClick={() => {
                const params = new URLSearchParams(searchParams)
                params.delete('signal')
                setSearchParams(params)
              }}>Clear blocked filter</Button>
            </div>
          )}
          {data && workspace && triageView && ((boardReady && projectTasksActive) || workspaceTasksReady) && (
            <TaskTriage key={workspace.id + ':' + projectId} showAssignee
              tasks={taskList.map((task) => ({
                ...task, statusLabel: labelOf(task), blockerKeys: blockerKeys(task),
                assignee: data.people.find(({ id }) => id === task.assigneeId)?.name ?? 'Unassigned',
              }))}
              emptyMessage={blockedOnly ? 'No open tasks are blocked.' : undefined}
              renderActivity={(id) => <TeamActivityPanel session={session} workspaceId={workspace.id} kind="tasks" id={id} />}
              onOpen={(id) => {
                const task = taskList.find((candidate) => candidate.id === id)
                if (task) openTask(task)
              }} />
          )}
          {data && !triageView && ((boardReady && projectTasksActive) || workspaceTasksReady) && (
            <TeamTaskView data={data} boardView={boardReady && boardView} workspaceTasksReady={workspaceTasksReady}
              taskList={taskList} taskFilter={activeFilter} boardSort={boardSort} canWrite={canWrite} blockerKeys={blockerKeys}
              openTask={openTask} moveTask={moveTask} addTaskInStatus={(status, id) => openTask(undefined, status, undefined, id)} />
          )}
          {data?.role === 'admin' && manageStatuses && (
            <WorkflowStatusDialog customStatuses={data.workflowStatuses ?? []} roles={TEAM_STATUS_ORDER}
              maxLabelLength={40} pending={pending} error={error} onSave={team.saveWorkflow}
              onRemove={async (id) => {
                const removed = await team.removeWorkflow(id)
                if (removed && taskFilter === id) setTaskFilter('all')
                return removed
              }}
              onClose={() => { setManageStatuses(false); clearError() }} />
          )}
          {data?.role === 'admin' && membersOpen && workspace && (
            <TeamMembersDialog key={workspace?.id} members={data.members} accountId={session.account.id} pending={pending}
              onRoleChange={team.changeMemberRole} onRemove={team.removeMember}
              invitations={<TeamInvitations session={session} workspaceId={workspace.id} />} onClose={() => setMembersOpen(false)} />
          )}
          {canWrite && projectDialog && (
            <TeamProjectDialog key={projectDialog} project={projectDialog === 'edit' ? project : undefined}
              pending={pending} error={error} onSave={team.saveProject}
              onClose={() => { setProjectDialog(null); clearError() }} />
          )}
          {data && workspace && taskDraft && (
            <TeamTaskDialog key={taskDraft.id ?? 'new'} canWrite={canWrite} data={data} session={session} workspaceId={workspace.id} hasProject={!!project} taskDraft={taskDraft} setTaskDraft={setTaskDraft}
              pending={pending} error={error} onSave={team.saveTask} onDelete={team.deleteTask} onOpenTask={openTask}
              onReload={async (id) => {
                const latest = await team.loadTask(id)
                if (latest) openTask(latest)
              }}
              onClose={() => { setTaskDraft(null); clearError() }} />
          )}
        </>
      )}
      {invitation && !isTauri() && (
        <TeamInviteClaim token={invitation} origin={window.location.origin}
          onClaimed={(acceptedEmail, acceptedPassword) => auth.signIn(window.location.origin, acceptedEmail, acceptedPassword)}
          onClose={() => navigate({ pathname: location.pathname, search: location.search, hash: '' }, { replace: true })} />
      )}
    </div>
    </AppShell>
  )
}
