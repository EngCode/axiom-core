/**======> Reference By Comment <======
 * ===> 01 - Imports & Calendar Entries
 * ===> 02 - Calendar Board
 * ===> 03 - Calendar View
 */

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Circle, CircleCheck, Flag, LayoutGrid, List, Plus, Target } from 'lucide-react'

import { ActionButton, ToggleButton } from '@/components/sdk-controls'
import { Button, IconButton, Select } from '@/components/ui'
import { calendarDates, shiftCalendar, validCalendarDate, type CalendarEntry, type CalendarMode, type CalendarProject } from '@/lib/calendar'
import { cn, formatDate, localDateFromISO, localISODate } from '@/lib/utils'

type CalendarProps = {
  entries: CalendarEntry[]
  projects: CalendarProject[]
  initialProject?: string
  onOpen: (entry: CalendarEntry) => void
  onCreate?: (date: string, projectId?: string) => void
  createLabel?: string
  actions?: ReactNode
}

function CalendarItem({ entry, project, detailed, onOpen }: {
  entry: CalendarEntry
  project?: CalendarProject
  detailed?: boolean
  onOpen: () => void
}) {
  const Icon = entry.kind === 'target' ? Target : entry.kind === 'milestone' ? Flag : entry.completed ? CircleCheck : Circle
  const checklist = detailed ? entry.checklist ?? [] : []
  return (
    <ActionButton
      type="button"
      title={entry.title}
      onClick={onOpen}
      style={project?.color ? { '--calendar-color': project.color } as CSSProperties : undefined}
      className={cn('calendar-event w-full min-w-0 text-start', detailed && 'calendar-event-detail')}
    >
      <span className="flex min-w-0 items-start gap-2">
        <Icon aria-hidden="true" className={cn('mt-0.5 shrink-0', detailed ? 'size-4' : 'size-3')} />
        <span className={cn('min-w-0 font-medium', detailed ? 'leading-snug' : 'truncate')}>{entry.title}</span>
      </span>
      {detailed && (
        <>
          <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-fg-muted">
            {entry.key && <span className="font-mono text-fg-subtle">{entry.key}</span>}
            {project?.name && <span>{project.name}</span>}
            {entry.assignee && <span>{entry.assignee}</span>}
          </span>
          {checklist.length > 0 && (
            <span className="mt-3 block space-y-1 border-t border-line pt-2">
              {checklist.slice(0, 3).map((item) => (
                <span key={item.id} className="flex items-center gap-1.5 text-[11px] text-fg-muted">
                  {item.done ? <CircleCheck aria-hidden="true" className="size-3 shrink-0 text-ok" /> : <Circle aria-hidden="true" className="size-3 shrink-0" />}
                  <span className={cn('truncate', item.done && 'line-through')}>{item.text}</span>
                </span>
              ))}
              {checklist.length > 3 && <span className="block text-[10px] text-fg-subtle">+{checklist.length - 3} checklist items</span>}
            </span>
          )}
          {(entry.status || entry.labels?.length) ? (
            <span className="mt-3 flex flex-wrap gap-1.5">
              {entry.status && <span className="calendar-status rounded-full px-2 py-0.5 text-[10px] font-medium">{entry.status}</span>}
              {entry.labels?.slice(0, 2).map((label) => (
                <span key={label} className="rounded-full border border-line px-2 py-0.5 text-[10px] text-fg-muted">{label}</span>
              ))}
            </span>
          ) : null}
        </>
      )}
    </ActionButton>
  )
}

//=====> Calendar Board <=====//

function CalendarBoard({ date, mode, today, byDay, projects, onSelectDay, onOpen }: {
  date: string
  mode: CalendarMode
  today: string
  byDay: Map<string, CalendarEntry[]>
  projects: Map<string, CalendarProject>
  onSelectDay: (date: string, detail?: boolean) => void
  onOpen: (entry: CalendarEntry) => void
}) {
  const days = calendarDates(date, mode)
  const detailed = mode === 'detailed'
  return (
    <div className="calendar-surface slim-scroll min-w-0 overflow-x-auto rounded-card border border-line">
      <div className={cn('calendar-board', detailed && 'calendar-board-detailed')}>
        {detailed ? null : days.slice(0, 7).map((day) => (
          <div className="calendar-weekday" key={day}>
            {localDateFromISO(day).toLocaleDateString(undefined, { weekday: 'short' })}
          </div>
        ))}
        {days.map((day) => {
          const entries = byDay.get(day) ?? []
          const local = localDateFromISO(day)
          const visible = detailed ? entries : entries.slice(0, 3)
          return (
            <section
              key={day}
              aria-label={formatDate(day, 'long')}
              className={cn(
                'calendar-day',
                day === date && 'calendar-day-selected',
                day.slice(0, 7) !== date.slice(0, 7) && !detailed && 'calendar-day-adjacent',
              )}
            >
              <ActionButton
                type="button"
                aria-label={formatDate(day, 'long')}
                aria-current={day === today ? 'date' : undefined}
                onClick={() => onSelectDay(day)}
                className={cn('calendar-day-number', day === date && 'calendar-day-number-selected')}
              >
                {detailed && <span className="text-[11px]">{local.toLocaleDateString(undefined, { weekday: 'short' })}</span>}
                <span>{local.getDate()}</span>
              </ActionButton>
              <div className="calendar-day-items">
                {visible.map((entry) => (
                  <CalendarItem key={entry.id} entry={entry} detailed={detailed}
                    project={projects.get(entry.projectId ?? '')} onOpen={() => onOpen(entry)} />
                ))}
                {!detailed && entries.length > visible.length && (
                  <ActionButton type="button" onClick={() => onSelectDay(day, true)}
                    className="px-1 text-start text-[11px] text-fg-muted hover:text-fg">
                    +{entries.length - visible.length} more
                  </ActionButton>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

//=====> Calendar View <=====//

export function WorkspaceCalendar({ entries, projects, initialProject, onOpen, onCreate, createLabel = 'New issue', actions }: CalendarProps) {
  const today = localISODate()
  const [date, setDate] = useState(today)
  const [mode, setMode] = useState<CalendarMode>('compact')
  const [project, setProject] = useState(initialProject ?? '')
  const currentProject = projects.some((entry) => entry.id === project) ? project : ''
  const projectMap = useMemo(() => new Map(projects.map((entry) => [entry.id, entry])), [projects])
  const { byDay, unscheduled } = useMemo(() => {
    const byDay = new Map<string, CalendarEntry[]>()
    const unscheduled: CalendarEntry[] = []
    for (const entry of entries) {
      if (currentProject && entry.projectId !== currentProject) continue
      if (!validCalendarDate(entry.date)) {
        if (entry.kind === 'issue' && !entry.completed) unscheduled.push(entry)
        continue
      }
      const day = byDay.get(entry.date) ?? []
      day.push(entry)
      byDay.set(entry.date, day)
    }
    return { byDay, unscheduled }
  }, [entries, currentProject])
  const title = localDateFromISO(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const days = calendarDates(date, mode)
  const dateLabel = mode === 'compact' ? title : `${formatDate(days[0])} – ${formatDate(days[6])}`

  function selectDay(next: string, detail = false) {
    setDate(next)
    if (detail) setMode('detailed')
  }

  return (
    <div className="calendar-page space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.75rem,3vw,2.35rem)] leading-tight font-semibold tracking-[-0.045em] text-fg">Calendar</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted">Due dates and project deadlines across your workspace.</p>
        </div>
        {(onCreate || actions) && (
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {onCreate && (
              <Button variant="primary" onClick={() => onCreate(date, currentProject || undefined)}>
                <Plus aria-hidden="true" className="size-4" /> {createLabel}
              </Button>
            )}
          </div>
        )}
      </header>
      <div className="calendar-toolbar flex flex-wrap items-center justify-between gap-3 rounded-card border border-line px-3 py-2.5">
        <div className="flex items-center gap-1">
          <IconButton label="Previous period" onClick={() => setDate(shiftCalendar(date, mode, -1))}>
            <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          </IconButton>
          <h2 aria-live="polite" className="min-w-28 text-center text-[13px] font-semibold text-fg">{dateLabel}</h2>
          <IconButton label="Next period" onClick={() => setDate(shiftCalendar(date, mode, 1))}>
            <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </IconButton>
          <Button size="sm" variant="ghost" onClick={() => setDate(today)}>Today</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Filter calendar by project" value={currentProject} onValueChange={setProject} className="h-8 w-36 text-[12px]">
            <option value="">All projects</option>
            {projects.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </Select>
          <div role="group" aria-label="Calendar view" className="selection-tray calendar-mode flex items-center gap-0.5 border border-line">
            <ToggleButton pressed={mode === 'compact'} onPressedChange={() => setMode('compact')} className="selection-tab calendar-mode-option">
              <LayoutGrid aria-hidden="true" className="size-3.5" /> Compact
            </ToggleButton>
            <ToggleButton pressed={mode === 'detailed'} onPressedChange={() => setMode('detailed')} className="selection-tab calendar-mode-option">
              <List aria-hidden="true" className="size-3.5" /> Detailed
            </ToggleButton>
          </div>
        </div>
      </div>
      <div className={cn('grid gap-3', mode === 'compact' && 'xl:grid-cols-[12rem_minmax(0,1fr)]')}>
        {mode === 'compact' && (
          <aside aria-label="Unscheduled issues" className="calendar-surface rounded-card border border-line p-3">
            <h2 className="mb-2 flex items-center justify-between gap-2 text-[12px] font-semibold text-fg">
              Unscheduled <span className="text-[10px] font-normal tabular-nums text-fg-subtle">{unscheduled.length}</span>
            </h2>
            <div className="slim-scroll grid max-h-36 gap-1.5 overflow-y-auto xl:max-h-[30rem]">
              {unscheduled.map((entry) => <CalendarItem key={entry.id} entry={entry} project={projectMap.get(entry.projectId ?? '')} onOpen={() => onOpen(entry)} />)}
              {unscheduled.length === 0 && <p className="text-[11px] text-fg-subtle">No open issues without dates.</p>}
            </div>
          </aside>
        )}
        <CalendarBoard date={date} mode={mode} today={today} byDay={byDay} projects={projectMap} onSelectDay={selectDay} onOpen={onOpen} />
      </div>
      <p className="text-[11px] text-fg-subtle">
        {mode === 'detailed' && days.every((day) => !byDay.has(day)) ? 'No entries scheduled this week. ' : ''}
        Selected date: {formatDate(date, 'long')}
      </p>
    </div>
  )
}
