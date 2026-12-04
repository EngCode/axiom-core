/**======> Reference By Comment <======
 * ===> 01 - Imports & Navigation Model
 * ===> 02 - Navigation Links
 * ===> 03 - Workspace Switch
 * ===> 04 - Sidebar
 */

import {
  CalendarDays, ChevronDown, ChevronRight, CircleDot, FileText, Flag, FolderKanban, House,
  LayoutDashboard, Library, NotebookPen, Palette, PanelLeftClose, PanelLeftOpen, Search,
  Settings2, UserRound, Users, Wrench, X, type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import { ActionButton } from '@/components/sdk-controls'
import { Avatar, IconButton, Kbd } from '@/components/ui'
import { ProjectDot } from '@/components/issues/issue-bits'
import { projectIssuesPath } from '@/lib/personal/issues-route'
import { useApp } from '@/lib/store'
import { isTauri } from '@/lib/tauri'
import { useUI } from '@/lib/ui'
import { cn } from '@/lib/utils'

type NavEntry = { to: string; label: string; icon: LucideIcon; end?: boolean }

const PERSONAL_NAV: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/issues', label: 'Issues', icon: CircleDot },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/projects', label: 'Projects', icon: FolderKanban, end: true },
]

const TEAM_NAV: NavEntry[] = [
  { to: '/team', label: 'Projects', icon: FolderKanban, end: true },
  { to: '/team/tasks', label: 'Tasks', icon: CircleDot },
  { to: '/team/calendar', label: 'Calendar', icon: CalendarDays },
]

const RESOURCES_NAV: NavEntry[] = [
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/tools', label: 'Tools', icon: Wrench },
]

const TEAM_RESOURCES_NAV: NavEntry[] = [
  { to: '/team/notes', label: 'Notes', icon: NotebookPen },
  { to: '/team/documents', label: 'Documents', icon: FileText },
]

export interface TeamNavigation {
  name: string
  accountName?: string
  title: string
  view: 'projects' | 'tasks' | 'calendar' | 'project' | 'notes' | 'documents'
  projectId?: string
  projects: { id: string; name: string; taskCount: number; doneCount: number }[]
}

//=====> Navigation Links <=====//

function SidebarLink({ entry, collapsed, count, onNavigate }: {
  entry: NavEntry
  collapsed: boolean
  count?: number
  onNavigate: () => void
}) {
  const { to, label, icon: Icon, end } = entry
  return (
    <NavLink to={to} end={end} aria-label={label} title={label} onClick={onNavigate}
      className={cn(
        'sidebar-nav-link flex min-h-8 items-center gap-2.5 rounded-control px-2.5 py-1.5 text-[12.5px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg',
        collapsed && 'lg:justify-center lg:px-0',
      )}>
      {({ isActive }) => (
        <>
          <Icon aria-hidden="true" className={cn('size-4 shrink-0', isActive ? 'text-accent' : 'text-fg-subtle')} />
          <span className={cn('min-w-0 flex-1 truncate', collapsed && 'lg:hidden')}>{label}</span>
          {count !== undefined && <span className={cn('text-[10px] tabular-nums text-fg-subtle', collapsed && 'lg:hidden')}>{count}</span>}
        </>
      )}
    </NavLink>
  )
}

function ProjectNavigation({ id, name, count, team, icon, onNavigate }: {
  id: string; name: string; count: number; team?: boolean; icon: ReactNode; onNavigate: () => void
}) {
  const { pathname, search } = useLocation()
  const base = `${team ? '/team' : ''}/projects/${encodeURIComponent(id)}`
  const calendar = team ? '/team/calendar' : '/calendar'
  const params = new URLSearchParams(search)
  const section = params.get('tab')
  const onProject = pathname === base
  const inCalendar = pathname === calendar && params.get('project') === id
  const documents = team ? '/team/documents' : base
  const inDocuments = team ? pathname === documents && params.get('project') === id : onProject && section === 'documents'
  const expanded = onProject || inCalendar || inDocuments
  const projectTasks = team ? `${base}?tab=tasks` : projectIssuesPath(id)
  const links = [
    { to: projectTasks, label: team ? 'Tasks' : 'Issues', icon: CircleDot, active: onProject && (team ? !section || section === 'tasks' : section === 'issues') },
    { to: `${calendar}?project=${encodeURIComponent(id)}`, label: 'Calendar', icon: CalendarDays, active: inCalendar },
    { to: `${base}?tab=milestones`, label: 'Milestones', icon: Flag, active: onProject && section === 'milestones' },
    { to: team ? `${documents}?project=${encodeURIComponent(id)}` : `${base}?tab=documents`, label: 'Documents', icon: FileText, active: inDocuments },
  ]
  return (
    <div className="min-w-0">
      <Link to={team ? `${base}?tab=overview` : base} onClick={onNavigate} title={name}
        aria-current={onProject && (team ? section === 'overview' : !section || section === 'overview') ? 'page' : undefined}
        className="sidebar-project-link flex min-h-8 items-center gap-2 rounded-control px-2.5 py-1.5 text-[12px] text-fg-muted hover:bg-surface-2 hover:text-fg">
        {icon}
        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
        <span className="text-[10px] tabular-nums text-fg-subtle">{count}</span>
        {expanded ? <ChevronDown aria-hidden="true" className="size-3 shrink-0 text-fg-subtle" /> : <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-fg-subtle rtl:rotate-180" />}
      </Link>
      {expanded && (
        <div className="sidebar-project-children my-1 space-y-0.5">
          {links.map(({ to, label, icon: Icon, active }) => (
            <Link key={to} to={to} onClick={onNavigate} aria-current={active ? 'page' : undefined}
              className="sidebar-nav-link flex items-center gap-2 rounded-control px-2.5 py-1.5 text-[12px] text-fg-muted hover:bg-surface-2 hover:text-fg">
              <Icon aria-hidden="true" className={cn('size-3.5 shrink-0', active ? 'text-accent' : 'text-fg-subtle')} /> {label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

//=====> Workspace Switch <=====//

function WorkspaceSwitch({ team, collapsed, onNavigate }: { team: boolean; collapsed: boolean; onNavigate: () => void }) {
  const location = useLocation()

  function switchWorkspace() {
    const { pathname, search } = window.location
    const current = /^\/team(?:\/|$)/.test(pathname) ? 'team' : 'personal'
    try {
      window.sessionStorage.setItem(`axiom.workspace.last.${current}`, pathname + search)
    } catch { /* Workspace links still work without storage. */ }
    onNavigate()
  }

  function destination(side: 'personal' | 'team') {
    try {
      const path = window.sessionStorage.getItem(`axiom.workspace.last.${side}`)
      if (path?.startsWith('/') && !path.startsWith('//') && !path.includes('\\') &&
          /^\/team(?:\/|\?|$)/.test(path) === (side === 'team')) return path
    } catch { /* Use the workspace home. */ }
    return side === 'team' ? '/team' : '/'
  }

  return (
    <nav aria-label="Switch workspace" className="px-2 pt-1 pb-1">
      <div className={cn('grid grid-cols-2 gap-1 rounded-control border border-line bg-surface-2 p-1', collapsed && 'lg:grid-cols-1')}>
        {[
          { key: 'personal' as const, label: 'Personal', icon: House, active: !team },
          { key: 'team' as const, label: 'Team', icon: Users, active: team },
        ].map(({ key, label, icon: Icon, active }) => (
          <Link
            key={key}
            to={active ? location.pathname + location.search : destination(key)}
            aria-label={`${label} workspace`}
            aria-current={active ? 'page' : undefined}
            title={`${label} workspace`}
            onClick={switchWorkspace}
            className={cn('flex items-center justify-center gap-1.5 rounded-control px-1.5 py-1.5 text-[11px] font-medium', active
              ? 'bg-surface text-fg shadow-sm'
              : 'text-fg-muted hover:text-fg')}
          >
            <Icon className="size-3.5 shrink-0" />
            <span className={cn(collapsed && 'lg:hidden')}>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}

//=====> Sidebar <=====//

export function Sidebar({ mobileOpen, onClose, team }: { mobileOpen: boolean; onClose: () => void; team?: TeamNavigation }) {
  const { state, toggleSidebar } = useApp()
  const { openPalette } = useUI()
  const identity = state.identity
  const collapsed = state.sidebarCollapsed
  const personalCounts = new Map<string, number>()
  let openIssues = 0
  if (!team) {
    for (const issue of state.issues) {
      if (issue.status === 'done') continue
      openIssues++
      if (issue.projectId) personalCounts.set(issue.projectId, (personalCounts.get(issue.projectId) ?? 0) + 1)
    }
  }
  const projects = team?.projects ?? state.projects
  const nav = team ? team.accountName ? TEAM_NAV : [{ to: '/team', label: 'Connect to team', icon: Users, end: true }] : PERSONAL_NAV
  const resources = team ? team.accountName ? TEAM_RESOURCES_NAV : [] : RESOURCES_NAV
  const owner = team?.accountName ?? identity.ownerName

  return (
    <aside aria-label="Sidebar" className={cn(
      'sidebar-frame fixed inset-y-0 start-0 z-40 flex w-[252px] shrink-0 flex-col rounded-e-[22px] border-e border-line lg:rounded-none lg:border-e-0',
      'transition-[width,transform] duration-200 lg:visible lg:static lg:z-auto lg:translate-x-0 lg:rtl:translate-x-0',
      mobileOpen ? 'visible translate-x-0 shadow-2xl' : 'invisible -translate-x-full rtl:translate-x-full',
      collapsed ? 'lg:w-[66px]' : 'lg:w-[236px]',
    )}>
      <div className={cn('flex items-center gap-2.5 px-3 pt-4 pb-3', collapsed && 'lg:flex-col lg:px-2')}>
        <img src="/brand/axiom-mark.png" alt="" className="size-8 shrink-0 rounded-[9px] border border-line" />
        <div className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
          <p className="truncate text-[13px] font-semibold tracking-tight text-fg">{team ? team.name : identity.appName}</p>
          <p className="truncate text-[10.5px] text-fg-subtle">{team ? 'Team workspace' : identity.workspaceName}</p>
        </div>
        <IconButton label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleSidebar} className="hidden size-7 lg:grid">
          {collapsed ? <PanelLeftOpen aria-hidden="true" className="size-4" /> : <PanelLeftClose aria-hidden="true" className="size-4" />}
        </IconButton>
        <IconButton label="Close navigation" className="lg:hidden" onClick={onClose}><X aria-hidden="true" className="size-4" /></IconButton>
      </div>

      {(!team || isTauri() || import.meta.env.DEV) && <WorkspaceSwitch team={!!team} collapsed={collapsed} onNavigate={onClose} />}
      {!team && (
        <div className="px-2 pt-2 pb-1">
          <ActionButton aria-label="Search workspace" type="button" onClick={() => { openPalette(); onClose() }}
            className={cn('flex min-h-8 w-full items-center gap-2 rounded-control border border-line px-2.5 py-1.5 text-[12px] text-fg-muted hover:border-line-strong hover:bg-surface-2',
              collapsed && 'lg:justify-center lg:px-0')}>
            <Search aria-hidden="true" className="size-3.5 shrink-0" />
            <span className={cn('flex-1 text-start', collapsed && 'lg:hidden')}>Search</span>
            <Kbd className={cn(collapsed && 'lg:hidden')}>Ctrl K</Kbd>
          </ActionButton>
        </div>
      )}

      <nav aria-label={team ? 'Team navigation' : 'Primary navigation'} className="slim-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-2 py-3">
        <div className="space-y-0.5">
          <p className={cn('sidebar-section-title px-2.5 pb-1', collapsed && 'lg:hidden')}>Workspace</p>
          {nav.map((entry) => <SidebarLink key={entry.to} entry={entry} collapsed={collapsed} onNavigate={onClose}
            count={!team && entry.to === '/issues' ? openIssues : undefined} />)}
        </div>
        {projects.length > 0 && (
          <div className={cn('space-y-0.5 border-t border-line pt-3', collapsed && 'lg:hidden')}>
            <p className="sidebar-section-title px-2.5 pb-1">{team ? 'Shared projects' : 'Project shortcuts'}</p>
            {team ? team.projects.map((project) => (
              <ProjectNavigation key={project.id} id={project.id} name={project.name} team count={project.taskCount - project.doneCount}
                onNavigate={onClose} icon={<FolderKanban aria-hidden="true" className="size-3.5 shrink-0 text-accent" />} />
            )) : state.projects.map((project) => (
              <ProjectNavigation key={project.id} id={project.id} name={project.name} count={personalCounts.get(project.id) ?? 0}
                onNavigate={onClose} icon={<ProjectDot project={project} />} />
            ))}
          </div>
        )}
        {resources.length > 0 && (
          <div className="space-y-0.5 border-t border-line pt-3">
            <p className={cn('sidebar-section-title px-2.5 pb-1', collapsed && 'lg:hidden')}>Resources</p>
            {resources.map((entry) => <SidebarLink key={entry.to} entry={entry} collapsed={collapsed} onNavigate={onClose} />)}
          </div>
        )}
      </nav>

      <div className="space-y-1.5 border-t border-line p-2">
        {!team && <SidebarLink entry={{ to: '/appearance', label: 'Appearance', icon: Palette }} collapsed={collapsed} onNavigate={onClose} />}
        {team && !team.accountName ? null : (
          <Link to={team ? '/team' : '/user'} onClick={onClose} aria-label={team ? 'Team workspace home' : 'User settings'}
            className={cn('flex items-center gap-2 rounded-control border border-line bg-surface/70 px-2 py-1.5 hover:bg-surface-2', collapsed && 'lg:justify-center lg:px-0')}>
            {owner ? <Avatar name={owner} size="sm" /> : <UserRound aria-hidden="true" className="size-4 text-fg-subtle" />}
            <span className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
              <span className="block truncate text-[11px] font-semibold text-fg">{owner}</span>
              <span className="block text-[10px] text-fg-subtle">{team ? 'Shared workspace' : 'Personal settings'}</span>
            </span>
            {!team && <Settings2 aria-hidden="true" className={cn('size-3.5 text-fg-subtle', collapsed && 'lg:hidden')} />}
          </Link>
        )}
      </div>
    </aside>
  )
}
