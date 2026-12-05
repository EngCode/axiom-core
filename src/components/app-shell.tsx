/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Shell Layout
 */

import { useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { cn } from '@/lib/utils'

import { AppBackground } from './app-background'
import { Sidebar, type TeamNavigation } from './sidebar'
import { Topbar } from './topbar'

export function AppShell({ team, children }: { team?: TeamNavigation; children?: ReactNode }) {
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const wide = location.pathname.endsWith('/calendar') || location.pathname === '/appearance'
  const [, firstArea, teamArea] = location.pathname.split('/')
  const area = firstArea === 'team' ? teamArea || 'projects' : firstArea || 'dashboard'

  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname, location.search])

  return (
    <div data-area={area} className="workspace-shell relative flex h-full min-h-0">
      <AppBackground scope="window" />
      <div className="workspace-frame relative z-10 flex min-h-0 min-w-0 flex-1">
        <Sidebar team={team} mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />

        {mobileNavOpen ? (
          <div
            className="fixed inset-x-0 bottom-0 top-[var(--desktop-title-bar-height,0px)] z-30 bg-black/50 backdrop-blur-[1px] lg:hidden"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        ) : null}

        <div className={cn('workspace-content relative z-10 flex min-h-0 min-w-0 flex-1 flex-col', wide && '[--workspace-page-width:1680px]')}>
          <Topbar team={team} onOpenMobileNav={() => setMobileNavOpen(true)} />

          <main id="main-scroll" className="slim-scroll min-h-0 flex-1 overflow-y-auto">
            <div className="workspace-page relative mx-auto w-full">
              <AppBackground scope="content" />
              <div className="relative">
                {children ?? <Outlet />}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
