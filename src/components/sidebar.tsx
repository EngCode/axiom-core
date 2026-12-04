/**======> Reference By Comment <======
 * ===> 01 - Imports & Type Definitions
 * ===> 02 - Navigation Model
 * ===> 03 - Sidebar Link Helper
 * ===> 04 - Sidebar Component
 */

//=====> Imports & Type Definitions <=====//

import { projectIssuesPath } from '@/lib/personal/issues-route'
import {
  ChevronDown,
  ChevronRight,
  CircleDot,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Library,
  NotebookPen,
  House,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useState } from 'react'

import { isTauri } from '@/lib/tauri'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'
import { cn } from '@/lib/utils'

import { ProjectDot } from '@/components/issues/issue-bits'
import { ThemePicker } from './appearance/theme-picker'
import { IconButton, Kbd } from './ui'
import { ActionButton } from '@/components/sdk-controls'

interface NavEntry {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

//=====> Navigation Model <=====//

const TOP_NAV: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
]

const WORKSPACE_NAV: NavEntry[] = [
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/issues', label: 'Issues', icon: CircleDot },
]

const SECONDARY_NAV: NavEntry[] = [
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/tools', label: 'Tools', icon: Wrench },
]

//=====> Sidebar Link Helper <====//

function SidebarLink({
  entry,
  collapsed,
  count,
  onNavigate,
}: {
  entry: NavEntry
  collapsed: boolean
  count?: number
  onNavigate?: () => void
}) {
  //===> Destructure Navigation Entry <===//
  const { to, label, icon: Icon, end } = entry

  //===> Render Link <===//
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-2.5 rounded-control px-2.5 py-1.5 text-[13px] transition-colors',
          collapsed && 'lg:justify-center lg:px-0',
          isActive
            ? 'bg-surface-2 font-medium text-fg'
            : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={cn(
              'size-4 shrink-0 transition-colors',
              isActive ? 'text-accent' : 'text-fg-subtle group-hover:text-fg-muted',
            )}
          />
          <span className={cn('flex-1 truncate text-start', collapsed && 'lg:hidden')}>{label}</span>
          {typeof count === 'number' ? (
            <span
              className={cn('text-[10.5px] tabular-nums text-fg-subtle', collapsed && 'lg:hidden')}
            >
              {count}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  )
}

export interface TeamNavigation {
  name: string
  accountName?: string
  title: string
  view: 'projects' | 'tasks' | 'project' | 'notes' | 'documents'
  projectId?: string
  projects: { id: string; name: string; taskCount: number; doneCount: number }[]
}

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

function TeamSidebarNav({ team, collapsed, onNavigate }: { team: TeamNavigation; collapsed: boolean; onNavigate: () => void }) {
  const entries = team.accountName
    ? [{ to: '/team', label: 'Projects', icon: FolderKanban, active: team.view === 'projects' },
       { to: '/team/tasks', label: 'Tasks', icon: CircleDot, active: team.view === 'tasks' },
       { to: '/team/notes', label: 'Notes', icon: NotebookPen, active: team.view === 'notes' },
       { to: '/team/documents', label: 'Documents', icon: FileText, active: team.view === 'documents' }]
    : [{ to: '/team', label: 'Connect to team', icon: Users, active: true }]

  return (
    <nav aria-label="Team navigation" className="slim-scroll min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-2">
      {entries.map(({ to, label, icon: Icon, active }) => (
        <Link key={to} to={to} onClick={onNavigate} title={label} aria-label={label} aria-current={active ? 'page' : undefined}
          className={cn('flex items-center gap-2.5 rounded-control px-2.5 py-1.5 text-[13px]', collapsed && 'lg:justify-center lg:px-0',
            active ? 'bg-surface-2 font-medium text-fg' : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg')}>
          <Icon className={cn('size-4 shrink-0', active ? 'text-accent' : 'text-fg-subtle')} />
          <span className={cn(collapsed && 'lg:hidden')}>{label}</span>
        </Link>
      ))}
      {team.projects.length > 0 && (
        <div className={cn('mt-3 space-y-0.5', collapsed && 'lg:hidden')}>
          <p className="px-2.5 pb-1 text-[9.5px] font-semibold tracking-[0.16em] text-fg-subtle uppercase">Shared projects</p>
          {team.projects.map((project) => (
            <Link key={project.id} to={`/team/projects/${encodeURIComponent(project.id)}`} onClick={onNavigate}
              aria-current={team.projectId === project.id ? 'page' : undefined}
              className={cn('flex items-center gap-2.5 rounded-control py-1.5 pe-2 ps-5 text-[12.5px]',
                team.projectId === project.id ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg')}>
              <FolderKanban className="size-3.5 shrink-0 text-fg-subtle" />
              <span className="min-w-0 flex-1 truncate">{project.name}</span>
              <span className="text-[10.5px] tabular-nums text-fg-subtle">{project.taskCount - project.doneCount}</span>
            </Link>
          ))}
        </div>
      )}
    </nav>
  )
}

//=====> Sidebar Component <=====//

export function Sidebar({ mobileOpen, onClose, team }: { mobileOpen: boolean; onClose: () => void; team?: TeamNavigation }) {
  //===> Read App State & UI Actions <===//
  const { state, toggleSidebar } = useApp()
  const { openPalette } = useUI()
  const location = useLocation()

  //===> Derive Identity & Layout <===//
  const identity = state.identity
  const collapsed = state.sidebarCollapsed
  const [workspaceOpen, setWorkspaceOpen] = useState(() => {
    try {
      return window.localStorage.getItem('axiom.sidebar.workspace') !== 'closed'
    } catch {
      return true
    }
  })

  //===> Compute Navigation Counts <===//
  const openIssues = state.issues.filter((issue) => issue.status !== 'done').length
  const activeProjects = state.projects.filter((project) => project.status === 'active').length
  const currentTab = new URLSearchParams(location.search).get('tab')

  const navCounts: Record<string, number> = {
    '/issues': openIssues,
    '/projects': activeProjects,
    '/notes': state.notes.length,
  }

  //===> Render Sidebar <===//
  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        'fixed inset-y-0 start-0 z-40 flex w-[252px] shrink-0 flex-col border-e border-line bg-surface',
        'transition-[width,transform] duration-200 lg:static lg:z-auto lg:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full rtl:translate-x-full',
        collapsed ? 'lg:w-[68px]' : 'lg:w-[252px]',
      )}
    >
      {/*=====> Workspace Identity <=====*/}
      <div className="flex items-center gap-2 px-3 pt-3.5 pb-2">
        <div className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-control border border-line bg-black shadow-sm">
          <img src="/brand/axiom-mark.png" alt="" className="size-full object-cover" />
        </div>
        <div className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
          <p className="truncate text-[13px] leading-tight font-semibold text-fg">
            {team ? team.name : identity.appName}
          </p>
          <p className="truncate text-[10.5px] leading-tight text-fg-subtle">
            {team ? team.accountName ?? 'Team workspace' : `${identity.ownerName} · ${identity.workspaceName}`}
          </p>
        </div>
        <IconButton label="Close navigation" className="lg:hidden" onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>

      {(!team || isTauri() || import.meta.env.DEV) && (
        <WorkspaceSwitch team={!!team} collapsed={collapsed} onNavigate={onClose} />
      )}

      {team ? <TeamSidebarNav team={team} collapsed={collapsed} onNavigate={onClose} /> : (
        <>
      {/*=====> Palette Trigger <=====*/}
      <div className="px-2 pt-1 pb-2">
        <ActionButton
          type="button"
          onClick={() => {
            openPalette()
            onClose()
          }}
          className={cn(
            'flex w-full items-center gap-2 rounded-control border border-line bg-surface-2 px-2.5 py-1.5',
            'text-[12.5px] text-fg-subtle transition-colors hover:border-line-strong hover:text-fg-muted',
            collapsed && 'lg:justify-center lg:px-0',
          )}
        >
          <Search className="size-3.5 shrink-0" />
          <span className={cn('flex-1 text-start', collapsed && 'lg:hidden')}>Search…</span>
          <Kbd className={cn(collapsed && 'lg:hidden')}>⌘K</Kbd>
        </ActionButton>
      </div>

      {/*=====> Primary Navigation <=====*/}
      <nav aria-label="Primary" className="slim-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {TOP_NAV.map((entry) => (
          <SidebarLink key={entry.to} entry={entry} collapsed={collapsed} onNavigate={onClose} />
        ))}

        {/*====> Workspace Group <====*/}
        <div role="group" aria-labelledby="workspace-label" className="pt-3">
          <ActionButton
            id="workspace-label"
            type="button"
            onClick={() => {
              setWorkspaceOpen((value) => {
                const next = !value
                try {
                  window.localStorage.setItem('axiom.sidebar.workspace', next ? 'open' : 'closed')
                } catch {
                  /* private mode */
                }
                return next
              })
            }}
            aria-expanded={workspaceOpen}
            aria-controls="workspace-nav"
            className={cn(
              'flex w-full items-center justify-between gap-2 px-2.5 pb-1 text-[9.5px] font-semibold tracking-[0.16em] text-fg-subtle uppercase transition-colors hover:text-fg-muted',
              collapsed && 'lg:hidden',
            )}
          >
            <span>Workspace</span>
            {workspaceOpen ? (
              <ChevronDown className="size-3" />
            ) : (
              <ChevronRight className="size-3 rtl:rotate-180" />
            )}
          </ActionButton>

          <div id="workspace-nav" className={cn('space-y-0.5', !workspaceOpen && !collapsed && 'hidden')}>
            {WORKSPACE_NAV.map((entry) => (
              <SidebarLink
                key={entry.to}
                entry={entry}
                collapsed={collapsed}
                count={navCounts[entry.to]}
                onNavigate={onClose}
              />
            ))}
          </div>

          {/*====> Project Quick Links <====*/}
          <div className={cn('mt-1 space-y-0.5', collapsed && 'lg:hidden', !workspaceOpen && !collapsed && 'hidden')}>
            {state.projects.map((project) => {
              const projectOpenCount = state.issues.filter(
                (issue) => issue.projectId === project.id && issue.status !== 'done',
              ).length
              const isActive = location.pathname === `/projects/${encodeURIComponent(project.id)}` && currentTab === 'issues'

              return (
                <Link
                  key={project.id}
                  to={projectIssuesPath(project.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 rounded-control py-1.5 pe-2 ps-7 text-[12.5px] transition-colors',
                    isActive
                      ? 'bg-surface-2 text-fg'
                      : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg',
                  )}
                >
                  <ProjectDot project={project} />
                  <span className="flex-1 truncate">{project.name}</span>
                  <span className="text-[10.5px] tabular-nums text-fg-subtle">
                    {projectOpenCount}
                  </span>
                </Link>
              )
            })}

            <Link
              to="/projects"
              className="flex items-center gap-2.5 rounded-control py-1.5 pe-2 ps-7 text-[11.5px] text-fg-subtle transition-colors hover:bg-surface-2/70 hover:text-fg-muted"
            >
              <Plus className="size-3" />
              <span>Manage projects</span>
            </Link>
          </div>
        </div>

        {/*====> Secondary Navigation <====*/}
        <div className="space-y-0.5 pt-3">
          {SECONDARY_NAV.map((entry) => (
            <SidebarLink
              key={entry.to}
              entry={entry}
              collapsed={collapsed}
              count={navCounts[entry.to]}
              onNavigate={onClose}
            />
          ))}
        </div>
      </nav>
        </>
      )}

      {/*=====> Footer Controls <=====*/}
      <div className="mt-auto border-t border-line p-2">
        {!team && <Link
          to="/user"
          onClick={onClose}
          className={cn(
            'mb-1 flex items-center gap-2 rounded-control px-2 py-1.5 text-[11.5px] text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg',
            collapsed && 'lg:justify-center lg:px-0',
          )}
        >
          <Settings2 className="size-3.5 shrink-0" />
          <span className={cn(collapsed && 'lg:hidden')}>User</span>
        </Link>}
        <div className="flex items-center gap-0.5">
          <ThemePicker placement="up" />

          <IconButton
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={toggleSidebar}
            className="hidden lg:grid"
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </IconButton>
          <span
            className={cn(
              'ms-auto truncate px-1 text-[10px] text-fg-subtle',
              collapsed && 'lg:hidden',
            )}
          >
            {team ? team.accountName ? 'Shared workspace' : 'Team mode' : 'Saved locally'}
          </span>
        </div>
      </div>
    </aside>
  )
}
