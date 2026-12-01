import { STATUS_META } from '@/lib/meta'
import type { Role, TaskStatus } from './team-api'

export const ROLES: Record<Role, string> = { admin: 'Admin', member: 'Member', viewer: 'Viewer' }
export const TEAM_STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done']
export const TEAM_COLUMNS = TEAM_STATUS_ORDER.map((role) => ({ id: role, role, label: STATUS_META[role].label }))
