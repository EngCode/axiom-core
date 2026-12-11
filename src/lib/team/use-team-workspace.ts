/**======> Reference By Comment <======
 * ===> 01 - Imports & Contracts
 * ===> 02 - Workspace Queries & Actions
 */

//=====> Imports & Contracts <=====//

import { useCallback, useEffect, useState } from 'react'

import { callTeam, errorText, TeamError,
  type Role, type Task, type TeamProject, type TeamData, type SavedViewFilters } from './team-api'

import type { WorkflowStatus } from '@/lib/types'
import { useTeamSession } from './team-session'

type WorkspaceView = { projectId: string; taskIndex: boolean; calendar?: boolean }
export type TeamProjectDraft = Pick<TeamProject, 'name' | 'description' | 'targetDate' | 'color' | 'status'> & Partial<Pick<TeamProject, 'id' | 'revision'>>
export type TeamTaskDraft = Pick<Task, 'title' | 'status' | 'assigneeId' | 'projectId' | 'description' | 'priority' | 'dueDate' | 'workflowStatusId' | 'checklist' | 'parentId' | 'labels' | 'blockedBy'> & Partial<Pick<Task, 'id' | 'revision' | 'key'>> & { sourceProjectId?: string }

const WORKSPACE_REFRESH_MS = 2500

//=====> Workspace Queries & Actions <=====//

export function useTeamWorkspace({ projectId, taskIndex, calendar }: WorkspaceView) {
  const { session, restoring, workspaceId: selectedId, setWorkspaceId, expireSession } = useTeamSession()
  const [error, setError] = useState('')
  const [data, setData] = useState<TeamData | null>(null)
  const [accessLost, setAccessLost] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [pending, setPending] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const workspace = session?.workspaces.find((entry) => entry.id === selectedId) ?? session?.workspaces[0]
  const workspaceId = workspace?.id ?? ''
  const workspacePath = `/workspaces/${encodeURIComponent(workspaceId)}`

  useEffect(() => {
    if (!session || !workspaceId) return
    const connection = session
    const controller = new AbortController()
    const params = new URLSearchParams({ project: projectId, view: taskIndex ? 'tasks' : 'projects' })
    if (calendar) params.set('include', 'milestones')
    let timer: number | undefined

    async function poll() {
      try {
        const next = await callTeam<TeamData>(connection.origin, `${workspacePath}?${params}`, {
          token: connection.token, signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setData({ ...next, projects: next.projects.map((project) => ({ ...project, color: project.color ?? 'violet', status: project.status ?? 'active' })) })
        setAccessLost(false)
        setRefreshError('')
      } catch (error) {
        if (controller.signal.aborted) return
        setRefreshError(errorText(error))
        if (error instanceof TeamError && (error.status === 401 || error.status === 403)) {
          setData(null)
          setAccessLost(true)
          if (error.status === 401) {
            expireSession(connection.token)
            return
          }
        }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, WORKSPACE_REFRESH_MS)
    }

    void poll()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [session, workspaceId, workspacePath, projectId, taskIndex, calendar, refresh, expireSession])

  const clearError = useCallback(() => setError(''), [setError])

  function selectWorkspace(id: string) {
    setData(null)
    setError('')
    setRefreshError('')
    setAccessLost(false)
    setWorkspaceId(id)
  }

  async function write(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: object) {
    if (!session || !workspaceId) return false
    setPending(true)
    setError('')
    try {
      await callTeam(session.origin, `${workspacePath}${path}`, { token: session.token, method, body })
      return true
    } catch (error) {
      setError(errorText(error))
      return false
    } finally {
      setRefresh((current) => current + 1)
      setPending(false)
    }
  }

  function taskProjectPath(projectId: string) {
    return `/projects/${encodeURIComponent(projectId)}/tasks`
  }

  function saveTask({ id, key: _key, projectId, sourceProjectId, ...task }: TeamTaskDraft) {
    const path = taskProjectPath(sourceProjectId ?? projectId)
    return id ? write('PATCH', `${path}/${encodeURIComponent(id)}`, { ...task, projectId }) : write('POST', path, task)
  }

  function deleteTask({ id, projectId, sourceProjectId, revision }: TeamTaskDraft) {
    if (!id) return Promise.resolve(false)
    return write('DELETE', `${taskProjectPath(sourceProjectId ?? projectId)}/${encodeURIComponent(id)}`, { revision })
  }

  async function loadTask(id: string) {
    if (!session || !workspaceId) return null
    setPending(true)
    setError('')
    try {
      return await callTeam<Task>(session.origin, `${workspacePath}/tasks/${encodeURIComponent(id)}`, { token: session.token })
    } catch (error) {
      setError(errorText(error))
      return null
    } finally {
      setPending(false)
    }
  }

  return {
    session, restoring, workspace, data, pending, error, refreshError, accessLost,
    selectWorkspace, saveTask,
    deleteTask, loadTask, clearError,
    saveWorkflow: ({ id, ...fields }: WorkflowStatus) => id
      ? write('PATCH', '/workflow/' + encodeURIComponent(id), fields)
      : write('POST', '/workflow', fields),
    removeWorkflow: (id: string) => write('DELETE', '/workflow/' + encodeURIComponent(id)),
    saveProject: ({ id, ...fields }: TeamProjectDraft) => id
      ? write('PATCH', '/projects/' + encodeURIComponent(id), fields)
      : write('POST', '/projects', fields),
    setProjectStatus: ({ id, revision }: TeamProject, status: TeamProject['status']) =>
      write('PATCH', '/projects/' + encodeURIComponent(id), { revision, status }),
    reorderProject: ({ id, revision }: TeamProject, beforeId: string | null) =>
      write('PATCH', '/projects/' + encodeURIComponent(id), { revision, beforeId }),
    deleteProject: ({ id, revision }: TeamProject) => write('DELETE', '/projects/' + encodeURIComponent(id), { revision }),
    changeMemberRole: (id: string, role: Role) => write('PATCH', `/members/${encodeURIComponent(id)}`, { role }),
    removeMember: (id: string) => write('DELETE', `/members/${encodeURIComponent(id)}`),
    saveView: (name: string, filters: SavedViewFilters) => write('POST', '/views', { name, filters, projectId: projectId || null }),
    deleteView: (id: string) => write('DELETE', '/views/' + encodeURIComponent(id)),
  }
}
