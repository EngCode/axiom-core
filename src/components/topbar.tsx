/**======> Reference By Comment <======
 * ===> 01 - Imports & Page Titles
 * ===> 02 - Top Bar Component
 */

import { ChevronRight, Menu, Plus, Search } from 'lucide-react'
import { useLocation } from 'react-router-dom'

import { useApp } from '@/lib/store'
import { toolById } from '@/lib/tools/tools'
import { PALETTE_SHORTCUT, useUI } from '@/lib/ui'

import type { TeamNavigation } from './sidebar'
import { Button, IconButton, Input, Kbd } from './ui'

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/issues': 'Issues',
  '/calendar': 'Calendar',
  '/appearance': 'Appearance',
  '/projects': 'Projects',
  '/notes': 'Notes',
  '/docs': 'Documentation',
  '/documents': 'Documents',
  '/library': 'Library',
  '/tools': 'Tools',
  '/user': 'User',
}

export function Topbar({ onOpenMobileNav, team }: { onOpenMobileNav: () => void; team?: TeamNavigation }) {
  const { state } = useApp()
  const { openPalette, openIssueDialog } = useUI()
  const location = useLocation()
  const projectId = location.pathname.startsWith('/projects/')
    ? location.pathname.split('/')[2]
    : undefined
  const project = projectId
    ? state.projects.find((candidate) => candidate.id === projectId)
    : undefined
  const tool = location.pathname.startsWith('/tools/')
    ? toolById(location.pathname.split('/')[2])
    : undefined
  const title = team?.title ?? project?.name ?? tool?.name ?? PAGE_TITLES[location.pathname] ?? 'Not found'

  function searchFromInput(input: HTMLInputElement) {
    const query = input.value
    if (!query) return
    input.value = ''
    openPalette(query)
  }

  return (
    <header className="workspace-topbar sticky top-0 z-20 shrink-0 border-b border-line bg-surface/80 backdrop-blur-md">
      <div className="workspace-topbar-inner mx-auto flex h-14 w-full items-center gap-2">
        <IconButton label="Open navigation" className="shrink-0 lg:hidden" onClick={onOpenMobileNav}>
          <Menu className="size-4" />
        </IconButton>

        <div className="flex min-w-0 items-center gap-1.5 text-[12.5px]">
          <span className="hidden max-w-44 shrink-0 truncate text-fg-subtle sm:inline">{team?.name ?? state.identity.workspaceName}</span>
          <ChevronRight aria-hidden="true" className="hidden size-3 shrink-0 text-fg-subtle rtl:rotate-180 sm:inline" />
          <span className="min-w-0 truncate font-semibold text-fg">{title}</span>
        </div>

        {!team && (
          <div className="ms-auto flex shrink-0 items-center gap-1.5">
            <div className="relative w-28 sm:w-44 lg:w-52">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 start-2.5 size-3.5 -translate-y-1/2 text-fg-subtle" />
              <Input
                type="search"
                aria-label="Search workspace"
                aria-haspopup="dialog"
                autoComplete="off"
                placeholder="Search…"
                controlSize="sm" className="ps-8 pe-2 lg:pe-14"
                onClick={() => openPalette()}
                onChange={(event) => {
                  if (event.nativeEvent instanceof InputEvent && event.nativeEvent.isComposing) return
                  searchFromInput(event.currentTarget)
                }}
                onCompositionEnd={(event) => searchFromInput(event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  openPalette()
                }}
              />
              <Kbd className="pointer-events-none absolute top-1/2 end-1.5 hidden -translate-y-1/2 lg:inline-flex">
                {PALETTE_SHORTCUT}
              </Kbd>
            </div>
            {location.pathname !== '/calendar' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => openIssueDialog()}
                aria-label="New issue"
                title="New issue — press C"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                <span className="hidden sm:inline">New issue</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
