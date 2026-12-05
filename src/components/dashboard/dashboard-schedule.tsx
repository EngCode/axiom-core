/**======> Reference By Comment <======
 * ===> 01 - Dashboard Weekly Schedule
 */

import { useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight, CircleCheck, CircleDot, Clock3 } from 'lucide-react'

import { ActionButton } from '@/components/sdk-controls'
import { Button, Card, CardHeader, IconButton } from '@/components/ui'
import { calendarDates, shiftCalendar, validCalendarDate } from '@/lib/calendar'
import type { Issue } from '@/lib/types'
import { formatDate, localDateFromISO } from '@/lib/utils'
import { WidgetIcon, WidgetLink } from './dashboard-widgets'

export function DashboardSchedule({ issues, today, statusLabel, openIssue }: {
  issues: Issue[]
  today: string
  statusLabel: (issue: Issue) => string
  openIssue: (id: string) => void
}) {
  const [date, setDate] = useState(today)
  const week = calendarDates(date, 'detailed')
  const daySet = new Set(week)
  const entries = issues.flatMap((issue) => {
    const dueDate = issue.dueDate
    return dueDate && validCalendarDate(dueDate) && daySet.has(dueDate) ? [{ issue, dueDate }] : []
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const visible = entries.slice(0, 5)
  const firstDue = entries[0]?.dueDate
  const firstDay = week.findIndex((day) => day === today || day === firstDue)
  const days = week.slice(Math.max(0, firstDay))
  const range = `${formatDate(week[0])} – ${formatDate(week.at(-1) ?? date)}`

  return (
    <Card aria-label="Weekly schedule" className="min-w-0">
      <CardHeader title="Weekly schedule" icon={<WidgetIcon icon={CalendarRange} />} action={<WidgetLink to="/calendar">Calendar</WidgetLink>} className="dashboard-widget-header" />
      <div className="flex flex-wrap items-center gap-1 px-4 pb-1.5">
        <IconButton label="Previous week" onClick={() => setDate(shiftCalendar(date, 'detailed', -1))}>
          <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        </IconButton>
        <span aria-live="polite" className="min-w-25 text-center text-[12px] font-medium text-fg">{range}</span>
        <IconButton label="Next week" onClick={() => setDate(shiftCalendar(date, 'detailed', 1))}>
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </IconButton>
        <Button variant="ghost" size="sm" onClick={() => setDate(today)}>This week</Button>
      </div>
      <div className="dashboard-schedule-scroll slim-scroll mx-3 mb-3 overflow-x-auto rounded-control border border-line" role="region" aria-label="Task dates by weekday" tabIndex={0}>
        <table className="dashboard-schedule-grid w-full table-fixed text-[11px]" style={{ minInlineSize: `${10.5 + days.length * 6.5}rem` }}>
          <thead>
            <tr>
              <th scope="col" className="dashboard-schedule-name text-start font-medium text-fg-muted">Task</th>
              {days.map((day) => (
                <th key={day} scope="col" data-today={day === today || undefined} className="px-1 py-2 text-center font-medium text-fg-muted">
                  <time dateTime={day} aria-current={day === today ? 'date' : undefined} className="whitespace-nowrap">
                    {localDateFromISO(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}
                  </time>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ issue, dueDate }) => {
              const label = statusLabel(issue)
              const tone = issue.status === 'done' ? 'done' : dueDate < today ? 'overdue' : issue.status
              const Icon = tone === 'done' ? CircleCheck : tone === 'overdue' ? Clock3 : CircleDot
              return (
                <tr key={issue.id}>
                  <th scope="row" className="dashboard-schedule-name text-start font-medium">
                    <span className="block truncate text-fg" title={issue.title}>{issue.title}</span>
                    <span className="block truncate text-[10px] font-normal text-fg-subtle">{issue.key}</span>
                  </th>
                  {days.map((day) => (
                    <td key={day} data-today={day === today || undefined} className="px-2 py-1">
                      {dueDate === day && (
                        <ActionButton data-tone={tone} className="dashboard-schedule-event flex min-h-7 w-full min-w-0 items-center gap-1.5 rounded-control px-2.5 py-1 text-start leading-tight"
                          aria-label={`${issue.title}, ${tone === 'overdue' ? `Overdue, ${label}` : label}, ${formatDate(day)}`} title={`${issue.title} · ${label}`}
                          onClick={() => openIssue(issue.id)}>
                          <Icon aria-hidden="true" className="size-3 shrink-0" />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{tone === 'overdue' ? 'Overdue' : label}</span>
                        </ActionButton>
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
            {visible.length === 0 && (
              <tr><td colSpan={days.length + 1} className="px-3 py-6 text-center text-fg-muted">No tasks have due dates this week.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {entries.length > visible.length && (
        <p className="px-4 pb-3 text-[11px] text-fg-subtle">{entries.length - visible.length} more in Calendar</p>
      )}
    </Card>
  )
}
