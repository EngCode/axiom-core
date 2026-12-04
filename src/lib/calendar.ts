/**======> Reference By Comment <======
 * ===> 01 - Calendar Types
 * ===> 02 - Calendar Date Ranges
 */

import type { ChecklistItem } from '@/lib/types'
import { addDaysISO, localDateFromISO, localISODate } from '@/lib/utils'

//=====> Calendar Types <=====//

export type CalendarProject = { id: string; name: string; color?: string }

export type CalendarEntry = {
  id: string
  title: string
  date: string | null
  projectId: string | null
  kind: 'issue' | 'milestone' | 'target'
  status?: string
  completed?: boolean
  key?: string
  labels?: string[]
  assignee?: string
  checklist?: ChecklistItem[]
}

export type CalendarMode = 'compact' | 'detailed'

//=====> Calendar Date Ranges <=====//

export function weekStart(date: string): string {
  const local = localDateFromISO(date)
  return addDaysISO(-((local.getDay() + 6) % 7), local)
}

export function calendarDates(date: string, mode: CalendarMode): string[] {
  const local = localDateFromISO(date)
  const monthStart = new Date(local.getFullYear(), local.getMonth(), 1)
  const start = localDateFromISO(weekStart(mode === 'compact' ? localISODate(monthStart) : date))
  const firstWeekday = (monthStart.getDay() + 6) % 7
  const monthLength = new Date(local.getFullYear(), local.getMonth() + 1, 0).getDate()
  const length = mode === 'compact' ? Math.ceil((firstWeekday + monthLength) / 7) * 7 : 7
  return Array.from({ length }, (_, index) => addDaysISO(index, start))
}

export function shiftCalendar(date: string, mode: CalendarMode, direction: number): string {
  const local = localDateFromISO(date)
  if (mode === 'detailed') return addDaysISO(direction * 7, local)
  const nextMonth = new Date(local.getFullYear(), local.getMonth() + direction, 1)
  const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate()
  nextMonth.setDate(Math.min(lastDay, local.getDate()))
  return localISODate(nextMonth)
}

export function validCalendarDate(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && localISODate(localDateFromISO(value)) === value
}
