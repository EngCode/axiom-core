/**======> Reference By Comment <======
 * ===> 01 - Imports & Contracts
 * ===> 02 - Session Restoration
 * ===> 03 - Workspace Queries & Actions
 */

//=====> Imports & Contracts <=====//

import { useCallback, useEffect, useState } from 'react'

import { callTeam, errorText, rememberSession, savedSession, serverOrigin, TeamError,
  type Role, type Session, type Task, type TeamProject, type TeamData } from './team-api'

import type { WorkflowStatus } from '@/lib/types'

type TeamIdentity = Pick<Session, 'account' | 'workspaces'>
type Credentials = Pick<Session, 'origin' | 'token'>
type WorkspaceView = { projectId: string; taskIndex: boolean; calendar?: boolean }
export type TeamProjectDraft = Pick<TeamProject, 'name' | 'description' | 'targetDate'> & Partial<Pick<TeamProject, 'id' | 'revision'>>
export type TeamTaskDraft = Pick<Task, 'title' | 'status' | 'assigneeId' | 'projectId' | 'description' | 'priority' | 'dueDate' | 'workflowStatusId' | 'checklist' | 'parentId'> & Partial<Pick<Task, 'id' | 'revision' | 'key'>> & { sourceProjectId?: string }

const WORKSPACE_REFRESH_MS = 2500

//=====> Session Restoration <=====//

function useTeamSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [restoring, setRestoring] = useState(() => Boolean(savedSession()))
  const [error, setError] = useState('')

  useEffect(() => {
    const credentials = savedSession()
    if (!credentials) return
    const controller = new AbortController()

    async function restore(credentials: Credentials) {
      try {
        const identity = await callTeam<TeamIdentity>(credentials.origin, '/me', {
          token: credentials.token, signal: controller.signal,
        })
        if (!controller.signal.aborted) setSession({ ...credentials, ...identity })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof TeamError && error.status === 401) {
          rememberSession(null)
          setError('Your session expired. Sign in again.')
        } else {
          setError('Could not restore your session. Refresh to retry or sign in again.')
        }
      } finally {
        if (!controller.signal.aborted) setRestoring(false)
      }
    }

    void restore(credentials)
    return () => controller.abort()
  }, [])

  return { session, setSession, restoring, error, setError }
}

//=====> Workspace Queries & Actions <=====//

export function useTeamWorkspace({ projectId, taskIndex, calendar }: WorkspaceView) {
  const { session, setSession, restoring, error, setError } = useTeamSession()
  const [selectedId, setSelectedId] = useState('')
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
        setData(next)
        setAccessLost(false)
        setRefreshError('')
      } catch (error) {
        if (controller.signal.aborted) return
        setRefreshError(errorText(error))
        if (error instanceof TeamError && (error.status === 401 || error.status === 403)) {
          setData(null)
          setAccessLost(true)
          if (error.status === 401) {
            rememberSession(null)
            setSession(null)
            setError('Your session expired. Sign in again.')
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
  }, [session, workspaceId, workspacePath, projectId, taskIndex, calendar, refresh, setSession, setError])

  const clearError = useCallback(() => setError(''), [setError])

  function selectWorkspace(id: string) {
    setData(null)
    setError('')
    setRefreshError('')
    setAccessLost(false)
    setSelectedId(id)
  }

  async function signIn(server: string, email: string, password: string) {
    setPending(true)
    setError('')
    try {
      const origin = serverOrigin(server)
      const { token } = await callTeam<{ token: string }>(origin, '/sessions', {
        method: 'POST', body: { email, password },
      })
      const identity = await callTeam<TeamIdentity>(origin, '/me', { token })
      rememberSession({ origin, token })
      selectWorkspace(identity.workspaces[0]?.id ?? '')
      setSession({ origin, token, ...identity })
      return true
    } catch (error) {
      setError(error instanceof TypeError ? 'Could not connect. Check the team server address and whether it is running.' : errorText(error))
      return false
    } finally {
      setPending(false)
    }
  }

  async function signOut() {
    if (!session) return
    setPending(true)
    try {
      await callTeam(session.origin, '/sessions/current', { token: session.token, method: 'DELETE' })
      setError('')
    } catch (error) {
      setError(error instanceof TeamError && error.status === 401 ? '' : 'Signed out locally. The team server could not confirm revocation.')
    } finally {
      rememberSession(null)
      setSession(null)
      setSelectedId('')
      setData(null)
      setAccessLost(false)
      setRefreshError('')
      setPending(false)
    }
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
    selectWorkspace, signIn, signOut, saveTask,
    deleteTask, loadTask, clearError,
    saveWorkflow: ({ id, ...fields }: WorkflowStatus) => id
      ? write('PATCH', '/workflow/' + encodeURIComponent(id), fields)
      : write('POST', '/workflow', fields),
    removeWorkflow: (id: string) => write('DELETE', '/workflow/' + encodeURIComponent(id)),
    saveProject: ({ id, ...fields }: TeamProjectDraft) => id
      ? write('PATCH', '/projects/' + encodeURIComponent(id), fields)
      : write('POST', '/projects', fields),
    changeMemberRole: (id: string, role: Role) => write('PATCH', `/members/${encodeURIComponent(id)}`, { role }),
    removeMember: (id: string) => write('DELETE', `/members/${encodeURIComponent(id)}`),
  }
}
