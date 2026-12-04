/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Route Table
 * ===> 03 - Global Overlays
 */

import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { AppShell } from '@/components/app-shell'
import { CommandPalette } from '@/components/command-palette'
import { ErrorBoundary } from '@/components/error-boundary'
import { IssueDialog } from '@/components/issues/issue-dialog'
import { AppProvider } from '@/lib/store'
import { UIProvider } from '@/lib/ui'
import { TeamSessionProvider } from '@/lib/team/team-session'
import AppearancePage from '@/pages/appearance'
import CalendarPage from '@/pages/calendar'
import DashboardPage from '@/pages/dashboard'
import DocumentsPage from '@/pages/documents'
const DocsPage = lazy(() => import('@/pages/docs'))
import IssuesPage from '@/pages/issues'
const LibraryPage = lazy(() => import('@/pages/library'))
import NotesPage from '@/pages/notes'
import ProjectDetailPage from '@/pages/project-detail'
import UserPage from '@/pages/user'
import TeamPage from '@/pages/team'
import ToolsPage from '@/pages/tools'
import ToolWorkspacePage from '@/pages/tool-workspace'
//====> Route Loading Fallback <====//
function RouteLoading() {
  //===> Render Fallback <===//
  return (
    <div className="grid min-h-[40vh] place-items-center text-[12px] text-fg-subtle" role="status">
      Loading…
    </div>
  )
}
import ProjectsPage from '@/pages/projects'

function PersonalOverlays() {
  const { pathname } = useLocation()
  if (pathname === '/team' || pathname.startsWith('/team/')) return null
  return <><CommandPalette /><IssueDialog /></>
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <UIProvider>
          <TeamSessionProvider>
{/*=====> Route Table <=====*/}

          <Routes>
            <Route path="team/*" element={<TeamPage />} />
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="issues" element={<IssuesPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="appearance" element={<AppearancePage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="docs" element={<Suspense fallback={<RouteLoading />}><DocsPage /></Suspense>} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route
                path="library"
                element={
                  <ErrorBoundary title="The Library could not be loaded">
                    <Suspense fallback={<RouteLoading />}>
                      <LibraryPage />
                    </Suspense>
                  </ErrorBoundary>
                }
              />
              <Route path="tools" element={<ToolsPage />} />
              <Route path="tools/:toolId" element={<ToolWorkspacePage />} />
              <Route path="user" element={<UserPage />} />
              <Route path="settings" element={<Navigate to="/user" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>

          {/* Global overlays — mounted once, opened from anywhere. */}
          <PersonalOverlays />
          </TeamSessionProvider>
        </UIProvider>
      </AppProvider>
    </BrowserRouter>
  )
}
