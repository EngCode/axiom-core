/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Team Workspace Page
 */

//=====> Imports & Types <=====//

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, LogOut, Plus, Users } from 'lucide-react'

import { AppShell } from '@/components/app-shell'
import { TeamMembersDialog } from '@/components/team/team-members-dialog'
import { TeamProjectDialog } from '@/components/team/team-project-dialog'
import { TeamTaskDialog } from '@/components/team/team-task-dialog'
import { TeamProjectOverview } from '@/components/team/team-project-overview'
import { TeamWriting } from '@/components/team/team-writing'
import { TeamTaskFilters, TeamTaskView } from '@/components/team/team-task-view'
import { Button, Card, Field, Input, PageHeader, Select } from '@/components/ui'
import { Link, useLocation, useMatch, useNavigate, useSearchParams } from 'react-router-dom'
import { type TaskBoardSort } from '@/lib/derive'
import { sanitizeSharedRichText } from '@/lib/rich-text'
import { formatDate } from '@/lib/utils'
import { isTauri } from '@/lib/tauri'

import { ROLES } from '@/lib/team/team-workflow'
import { PILOT_ORIGIN, savedSession, type Task, type TaskStatus } from '@/lib/team/team-api'
import { useTeamWorkspace, type TeamTaskDraft } from '@/lib/team/use-team-workspace'

//=====> Team Workspace Page <=====//

export default function TeamPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const projectRoute = useMatch('/team/projects/:projectId')
  const projectId = projectRoute?.params.projectId ?? ''
  const taskView = location.pathname === '/team/tasks'
  const writingView = /^\/team\/(notes|documents)\/?$/.exec(location.pathname)?.[1]
  const writingKind = writingView === 'notes' || writingView === 'documents' ? writingView : null
  const projectOverview = !projectId && !taskView && !writingKind
  const writingTitle = writingKind === 'notes' ? 'Notes' : 'Documents'
  const legacyProjectId = location.pathname === '/team' ? searchParams.get('project') : null
  const boardView = searchParams.get('view') !== 'list'
  const [taskQuery, setTaskQuery] = useState('')
  const [boardSort, setBoardSort] = useState<TaskBoardSort>('task-order')
  const [taskFilter, setTaskFilter] = useState<TaskStatus | 'all'>('all')
  const [projectFilter, setProjectFilter] = useState('all')
  const [server, setServer] = useState(() => savedSession()?.origin ?? (isTauri() || import.meta.env.DEV ? PILOT_ORIGIN : window.location.origin))
  const [projectDialog, setProjectDialog] = useState<'new' | 'edit' | null>(null)
  const [taskDraft, setTaskDraft] = useState<TeamTaskDraft | null>(null)
  const [membersOpen, setMembersOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const team = useTeamWorkspace({ projectId, taskIndex: taskView || !!writingKind })
  const { session, restoring, workspace, data, pending, error, refreshError, clearError, accessLost } = team
  const project = data?.projects.find((entry) => entry.id === projectId)
  const canWrite = !!data && data.role !== 'viewer'
  const boardReady = !!project && data?.taskProjectId === project.id

  const workspaceTasksReady = taskView && data?.taskScope === 'workspace'
  const taskList = (boardReady || workspaceTasksReady ? data?.tasks ?? [] : []).filter((task) =>
    (taskFilter === 'all' || task.status === taskFilter) &&
    (!taskView || projectFilter === 'all' || task.projectId === projectFilter) &&
    task.title.toLowerCase().includes(taskQuery.trim().toLowerCase())
  )

  useEffect(() => {
    if (legacyProjectId) navigate(`/team/projects/${encodeURIComponent(legacyProjectId)}`, { replace: true })
  }, [legacyProjectId, navigate])

  useEffect(() => {
    setTaskDraft(null)
    setProjectDialog(null)
    setTaskFilter('all')
    setProjectFilter('all')
    setTaskQuery('')
    clearError()
  }, [location.pathname, clearError])

  useEffect(() => {
    if (!accessLost) return
    setTaskDraft(null)
    setProjectDialog(null)
    setMembersOpen(false)
  }, [accessLost])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await team.signIn(server, email, password)) setPassword('')
  }

  async function signOut() {
    await team.signOut()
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

  function openTask(task?: Task, status: TaskStatus = 'todo', fromProject?: string) {
    clearError()
    setTaskDraft(task
      ? { ...task, description: sanitizeSharedRichText(task.description ?? ''), priority: task.priority ?? 'none', dueDate: task.dueDate ?? null }
      : { projectId: fromProject ?? project?.id ?? (projectFilter !== 'all' ? projectFilter : data?.projects[0]?.id ?? ''), title: '', description: '', priority: 'none', dueDate: null, status, assigneeId: null })
  }

  function moveTask(task: Task, status: TaskStatus) {
    if (!canWrite || pending) return
    const { id, projectId, title, assigneeId, revision, description, priority, dueDate } = task
    void team.saveTask({ id, projectId, title, assigneeId, revision, description, priority, dueDate, status })
  }

  return (
    <AppShell team={{
      name: workspace?.name ?? 'Team',
      accountName: session?.account.name,
      title: !session ? 'Connect' : project?.name ?? (writingKind ? writingTitle : taskView ? 'Tasks' : 'Projects'),
      view: writingKind ?? (projectId ? 'project' : taskView ? 'tasks' : 'projects'),
      projectId,
      projects: data?.projects ?? [],
    }}>
    <div className="space-y-5">
      {project && (
        <Button size="sm" variant="ghost" onClick={() => openProject('')}><ArrowLeft className="size-3.5" /> All projects</Button>
      )}
      {!(writingKind && session && workspace && data) ? <PageHeader
        eyebrow={workspace?.name ?? 'Team workspace'}
        title={project?.name ?? (taskView && session ? 'Tasks' : workspace ? 'Projects' : 'Team workspaces')}
        description={project ? [project.description || `Created by ${project.createdBy}`, project.targetDate && `Target ${formatDate(project.targetDate, 'long')}`].filter(Boolean).join(' · ') :
          session ? `Signed in as ${session.account.name}${data ? ` · ${ROLES[data.role]}` : ''}` :
          'Connect to your team and work on shared projects.'}
        actions={session && (
          <>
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
              <Button size="sm" variant="secondary" onClick={() => { clearError(); setProjectDialog('edit') }}>Edit project</Button>
            )}
            {canWrite && (boardReady || projectOverview || (workspaceTasksReady && data && data.projects.length > 0)) && (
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
        <Card className="max-w-lg p-5">
          <form className="space-y-3" onSubmit={signIn}>
            <Field label="Team server">
              <Input aria-label="Team server" type="url" required value={server} onChange={(event) => setServer(event.target.value)} />
            </Field>
            <Field label="Email">
              <Input aria-label="Email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Field label="Password">
              <Input aria-label="Password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            </Field>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <Button type="submit" variant="primary" size="sm" disabled={pending}>Sign in</Button>
          </form>
        </Card>
      ) : (
        <>
          {session.workspaces.length > 1 && (
            <Select className="w-auto" aria-label="Team workspace" value={workspace?.id ?? ''} onChange={(event) => {
              navigate('/team', { replace: true })
              team.selectWorkspace(event.target.value)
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
          {data && projectOverview && (
            <TeamProjectOverview projects={data.projects} canWrite={canWrite} onAddTask={(id) => openTask(undefined, 'todo', id)} />
          )}
          {data && (boardReady || workspaceTasksReady) && (
            <TeamTaskFilters projects={data.projects} boardReady={boardReady} boardView={boardView}
              workspaceTasksReady={workspaceTasksReady} taskQuery={taskQuery} taskFilter={taskFilter} projectFilter={projectFilter}
              boardSort={boardSort} setTaskQuery={setTaskQuery} setTaskFilter={setTaskFilter}
              setProjectFilter={setProjectFilter} setBoardSort={setBoardSort}
              onViewChange={(isBoard) => setSearchParams(isBoard ? {} : { view: 'list' })} />
          )}
          {taskView && !workspaceTasksReady && !refreshError && <p role="status" className="text-sm text-fg-muted">Loading team tasks…</p>}
          {data && projectId && !project && <Card className="p-4 text-sm text-fg-muted">This project is unavailable in the selected workspace.</Card>}
          {project && !boardReady && !refreshError && <p role="status" className="text-sm text-fg-muted">Loading project board…</p>}
          {data && (boardReady || workspaceTasksReady) && (
            <TeamTaskView data={data} boardView={boardReady && boardView} workspaceTasksReady={workspaceTasksReady}
              taskList={taskList} taskFilter={taskFilter} boardSort={boardSort} canWrite={canWrite}
              openTask={openTask} moveTask={moveTask} addTaskInStatus={(status) => openTask(undefined, status)} />
          )}
          {data?.role === 'admin' && membersOpen && (
            <TeamMembersDialog key={workspace?.id} members={data.members} accountId={session.account.id} pending={pending}
              onRoleChange={team.changeMemberRole} onRemove={team.removeMember} onClose={() => setMembersOpen(false)} />
          )}
          {canWrite && projectDialog && (
            <TeamProjectDialog key={projectDialog} project={projectDialog === 'edit' ? project : undefined}
              pending={pending} error={error} onSave={team.saveProject}
              onClose={() => { setProjectDialog(null); clearError() }} />
          )}
          {data && taskDraft && (
            <TeamTaskDialog canWrite={canWrite} data={data} hasProject={!!project} taskDraft={taskDraft} setTaskDraft={setTaskDraft}
              pending={pending} error={error} onSave={team.saveTask} onReload={openTask}
              onClose={() => { setTaskDraft(null); clearError() }} />
          )}
        </>
      )}
    </div>
    </AppShell>
  )
}
