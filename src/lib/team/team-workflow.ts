import { STATUS_META, STATUS_ORDER } from '@/lib/meta'
import type { TeamData, Task, Role, TaskStatus } from './team-api'

export const ROLES: Record<Role, string> = { admin: 'Admin', member: 'Member', viewer: 'Viewer' }
export const TEAM_STATUS_ORDER: TaskStatus[] = STATUS_ORDER
export const TEAM_COLUMNS = TEAM_STATUS_ORDER.map((role) => ({ id: role, role, label: STATUS_META[role].label }))

export function teamColumns(data: TeamData | null) {
  return [...TEAM_COLUMNS, ...(data?.workflowStatuses ?? [])]
}

export function teamColumnId(task: Pick<Task, 'status' | 'workflowStatusId'>) {
  return task.workflowStatusId ?? task.status
}
