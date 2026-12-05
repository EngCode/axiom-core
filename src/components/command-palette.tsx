/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Palette Item Builders
 * ===> 03 - Palette Component
 */

import { useMemo, type ReactNode } from 'react'
import { Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from '@ui-sdk/react/command'
import { Dialog, DialogBackdrop, DialogContent } from '@ui-sdk/react/dialog'
import {
  BookOpen,
  CalendarDays,
  CircleDot,
  FileText,
  CornerDownLeft,
  FolderKanban,
  LayoutDashboard,
  Library,
  NotebookPen,
  Palette,
  Settings2,
  Plus,
  Search,
  SquarePen,
  Wrench,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { STATUS_META } from '@/lib/meta'
import { THEMES, nextTheme, themeMeta } from '@/lib/themes/registry'
import { useApp } from '@/lib/store'
import { PALETTE_SHORTCUT, useUI } from '@/lib/ui'

import { StatusIcon } from '@/components/issues/issue-bits'
import { Kbd } from './ui'

interface PaletteItem {
  id: string
  group: 'Pages' | 'Actions' | 'Issues' | 'Notes'
  title: string
  subtitle?: string
  icon: ReactNode
  run: () => void
  keywords?: string
}

const GROUP_ORDER: PaletteItem['group'][] = ['Pages', 'Actions', 'Issues', 'Notes']

export function CommandPalette() {
  const { state, setTheme, customThemes, addNote } = useApp()
  const activeTheme = customThemes.active
  const { paletteQuery, setPaletteQuery, closePalette, openIssueDialog } = useUI()
  const navigate = useNavigate()
  const query = paletteQuery ?? ''

  const items = useMemo<PaletteItem[]>(() => {
    const openCount = state.issues.filter((issue) => issue.status !== 'done').length
    const activeProjects = state.projects.filter((project) => project.status === 'active').length
    const sortedIssues = [...state.issues].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    const sortedNotes = [...state.notes].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )

    const navigation: PaletteItem[] = [
      {
        id: 'page-dashboard',
        group: 'Pages',
        title: 'Dashboard',
        subtitle: 'Overview',
        icon: <LayoutDashboard className="size-3.5" />,
        keywords: 'home today start',
        run: () => navigate('/'),
      },
      {
        id: 'page-calendar',
        group: 'Pages',
        title: 'Calendar',
        subtitle: 'Due dates and project deadlines',
        icon: <CalendarDays className="size-3.5" />,
        keywords: 'schedule agenda month week',
        run: () => navigate('/calendar'),
      },
      {
        id: 'page-appearance',
        group: 'Pages',
        title: 'Appearance',
        subtitle: 'Themes and backgrounds',
        icon: <Palette className="size-3.5" />,
        keywords: 'theme colors preview settings',
        run: () => navigate('/appearance'),
      },
      {
        id: 'page-issues',
        group: 'Pages',
        title: 'Issues',
        subtitle: `${openCount} open`,
        icon: <CircleDot className="size-3.5" />,
        keywords: 'tasks todo backlog',
        run: () => navigate('/issues'),
      },
      {
        id: 'page-projects',
        group: 'Pages',
        title: 'Projects',
        subtitle: `${activeProjects} active`,
        icon: <FolderKanban className="size-3.5" />,
        keywords: 'initiatives workstreams',
        run: () => navigate('/projects'),
      },
      {
        id: 'page-notes',
        group: 'Pages',
        title: 'Notes',
        subtitle: `${state.notes.length} notes`,
        icon: <NotebookPen className="size-3.5" />,
        keywords: 'docs writing wiki',
        run: () => navigate('/notes'),
      },
      {
        id: 'page-documents',
        group: 'Pages',
        title: 'Documents',
        subtitle: 'Long-form workspace pages',
        icon: <FileText className="size-3.5" />,
        keywords: 'documents docs pages writing',
        run: () => navigate('/documents'),
      },
      {
        id: 'page-library',
        group: 'Pages',
        title: 'Library',
        subtitle: 'Media you already own',
        icon: <Library className="size-3.5" />,
        keywords: 'library media games movies series anime books music',
        run: () => navigate('/library'),
      },
      {
        id: 'page-tools',
        group: 'Pages',
        title: 'Tools',
        subtitle: 'Documentation, identity, appearance, data',
        icon: <Wrench className="size-3.5" />,
        keywords: 'tools settings documentation theme reset data',
        run: () => navigate('/tools'),
      },
      {
        id: 'page-docs',
        group: 'Pages',
        title: 'Documentation',
        subtitle: 'Offline reference',
        icon: <BookOpen className="size-3.5" />,
        keywords: 'docs help reference spec pages features',
        run: () => navigate('/docs'),
      },
    ]

    const actions: PaletteItem[] = [
      {
        id: 'action-new-issue',
        group: 'Actions',
        title: 'Create issue',
        subtitle: 'Shortcut: C',
        icon: <Plus className="size-3.5" />,
        keywords: 'new task add',
        run: () => openIssueDialog(),
      },
      {
        id: 'action-new-note',
        group: 'Actions',
        title: 'Create note',
        subtitle: 'Starts a blank page',
        icon: <SquarePen className="size-3.5" />,
        keywords: 'new doc writing',
        run: () => {
          const id = addNote()
          navigate(`/notes?note=${id}`)
        },
      },
      {
        id: 'action-settings',
        group: 'Actions',
        title: 'Personalization',
        subtitle: 'Appearance, profile and local data',
        icon: <Settings2 className="size-3.5" />,
        keywords: 'user profile identity appearance settings',
        run: () => navigate('/user'),
      },
    ]
    if (THEMES.length > 1) {
      actions.push({
        id: 'action-theme',
        group: 'Actions',
        title: 'Theme: ' + (activeTheme?.name ?? themeMeta(state.theme).name),
        subtitle: 'Switch to the next theme',
        icon: <Palette className="size-3.5" />,
        keywords: 'appearance theme',
        run: () => setTheme(nextTheme(activeTheme?.base ?? state.theme).id),
      })
    }

    const issues: PaletteItem[] = sortedIssues.slice(0, 40).map((issue) => ({
      id: `issue-${issue.id}`,
      group: 'Issues',
      title: issue.title,
      subtitle: `${issue.key} · ${STATUS_META[issue.status].label}`,
      icon: <StatusIcon status={issue.status} />,
      keywords: `${issue.key} ${issue.labels.join(' ')}`,
      run: () => openIssueDialog({ issueId: issue.id }),
    }))

    const notes: PaletteItem[] = sortedNotes.slice(0, 30).map((note) => ({
      id: `note-${note.id}`,
      group: 'Notes',
      title: note.title,
      subtitle: note.tags.map((tag) => `#${tag}`).join(' ') || 'Note',
      icon: <NotebookPen className="size-3.5" />,
      keywords: note.tags.join(' '),
      run: () => navigate(`/notes?note=${note.id}`),
    }))

    return [...navigation, ...actions, ...issues, ...notes]
  }, [state.issues, state.notes, state.projects, state.theme, activeTheme, navigate, openIssueDialog, addNote, setTheme])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) {
      return [
        ...items.filter((item) => item.group === 'Pages'),
        ...items.filter((item) => item.group === 'Actions'),
        ...items.filter((item) => item.group === 'Issues').slice(0, 5),
        ...items.filter((item) => item.group === 'Notes').slice(0, 4),
      ]
    }
    return items
      .filter((item) =>
        `${item.title} ${item.subtitle ?? ''} ${item.keywords ?? ''}`.toLowerCase().includes(needle),
      )
      .slice(0, 12)
  }, [items, query])

  return (
    <Dialog open={paletteQuery !== null} persistentElements={['[data-axiom-title-bar]']} onOpenChange={(open) => { if (!open) closePalette() }}>
      <DialogBackdrop className="top-[var(--desktop-title-bar-height,0px)] z-[60] bg-black/55 backdrop-blur-[3px]" />
      <DialogContent
        aria-label="Command palette"
        initialFocus="[data-slot='command-input']"
        className="material-dialog animate-pop-in fixed inset-auto top-[12vh] left-1/2 z-[60] m-0 block h-fit w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-surface/95 p-0 text-fg shadow-[0_32px_90px_-24px_rgba(0,0,0,0.6)]"
      >
        <Command
          data-axiom-control=""
          query={query}
          onQueryChange={setPaletteQuery}
          filter={false}
          onAction={(id) => {
            const item = visible.find((entry) => entry.id === id)
            if (!item) return
            closePalette()
            item.run()
          }}
        >
          <div className="command-search-row flex items-center gap-2.5 border-b border-line px-4">
            <Search aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" />
            <CommandInput
              data-axiom-control=""
              placeholder="Search issues, notes, or jump to…"
              aria-label="Search"
              className="h-12 min-w-0 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-subtle"
            />
            <Kbd>Esc</Kbd>
          </div>
          {visible.length === 0 && (
            <CommandEmpty className="px-3 py-5 text-center text-[13px] text-fg-subtle">
              No results for “{query.trim()}”
            </CommandEmpty>
          )}
          <CommandList data-axiom-control="" className="slim-scroll max-h-[52vh] overflow-y-auto p-2 empty:p-0">
            {GROUP_ORDER.map((group) => {
              const groupItems = visible.filter((item) => item.group === group)
              if (groupItems.length === 0) return null
              return (
                <CommandGroup key={group} className="mb-1">
                  <CommandGroupLabel className="px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-[0.14em] text-fg-subtle uppercase">
                    {group}
                  </CommandGroupLabel>
                  {groupItems.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.id}
                      label={item.title}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition-colors data-highlighted:bg-surface-2"
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded border border-line bg-surface-2 text-fg-muted">
                        {item.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] text-fg">{item.title}</span>
                        {item.subtitle ? (
                          <span className="block truncate text-[11px] text-fg-subtle">{item.subtitle}</span>
                        ) : null}
                      </span>
                      <CornerDownLeft aria-hidden="true" className="hidden size-3 shrink-0 text-fg-subtle group-data-highlighted:block" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )
            })}
          </CommandList>
          <div className="flex items-center gap-3 border-t border-line bg-surface-2/50 px-4 py-2 text-[10.5px] text-fg-subtle">
            <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
            <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
            <span className="ms-auto flex items-center gap-1"><Kbd>{PALETTE_SHORTCUT}</Kbd> toggle</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
