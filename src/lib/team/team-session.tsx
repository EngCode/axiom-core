/**======> Reference By Comment <======
 * ===> 01 - Session Contracts
 * ===> 02 - Session Provider
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

import { isTauri } from '@/lib/tauri'
import { callTeam, errorText, rememberSession, savedSession, serverOrigin, TeamError, type Session } from './team-api'
import { isTeamPath, personalWorkspaceVisited, rememberPersonalWorkspace, rememberWorkspaceRoute } from './workspace-navigation'

type TeamIdentity = Pick<Session, 'account' | 'workspaces'>

interface TeamSessionValue {
  session: Session | null
  restoring: boolean
  authError: string
  authPending: boolean
  canSwitchWorkspace: boolean
  workspaceId: string
  serverOriginHint: string
  setWorkspaceId: (id: string) => void
  signIn: (server: string, email: string, password: string, signal?: AbortSignal) => Promise<boolean>
  signOut: () => Promise<void>
  expireSession: (token: string) => void
}

const TeamSessionContext = createContext<TeamSessionValue | null>(null)

//=====> Session Provider <=====//

export function TeamSessionProvider({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation()
  const teamRoute = isTeamPath(pathname)
  const [session, setSession] = useState<Session | null>(null)
  const sessionRef = useRef<Session | null>(null)
  const [restoring, setRestoring] = useState(() => Boolean(savedSession()))
  const [authError, setAuthError] = useState('')
  const [authPending, setAuthPending] = useState(false)
  const [workspaceId, setWorkspaceId] = useState('')
  const [serverOriginHint, setServerOriginHint] = useState(() => savedSession()?.origin ?? '')
  const [visitedPersonal, setVisitedPersonal] = useState(() => !teamRoute || personalWorkspaceVisited())
  const busy = useRef(false)
  const canSwitchWorkspace = !teamRoute || visitedPersonal || isTauri() || import.meta.env.DEV

  const applySession = useCallback((next: Session | null) => {
    sessionRef.current = next
    setSession(next)
    setWorkspaceId(next?.workspaces[0]?.id ?? '')
    if (next) setServerOriginHint(next.origin)
  }, [])

  useEffect(() => {
    if (!teamRoute) {
      setVisitedPersonal(true)
      rememberPersonalWorkspace()
      rememberWorkspaceRoute('personal', pathname, search, hash)
    } else if (session) {
      rememberWorkspaceRoute('team', pathname, search, hash)
    }
  }, [teamRoute, pathname, search, hash, session])

  useEffect(() => {
    const credentials = savedSession()
    if (!credentials) return
    const controller = new AbortController()
    async function restore(credentials: Pick<Session, 'origin' | 'token'>) {
      try {
        const identity = await callTeam<TeamIdentity>(credentials.origin, '/me', {
          token: credentials.token, signal: controller.signal,
        })
        if (!controller.signal.aborted) applySession({ ...credentials, ...identity })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof TeamError && error.status === 401) {
          rememberSession(null)
          setAuthError('Your session expired. Sign in again.')
        } else {
          setAuthError('Could not restore your session. Refresh to retry or sign in again.')
        }
      } finally {
        if (!controller.signal.aborted) setRestoring(false)
      }
    }
    void restore(credentials)
    return () => controller.abort()
  }, [applySession])

  const expireSession = useCallback((token: string) => {
    if (sessionRef.current?.token !== token) return
    rememberSession(null)
    applySession(null)
    setAuthError('Your session expired. Sign in again.')
  }, [applySession])

  async function signIn(server: string, email: string, password: string, signal?: AbortSignal) {
    if (busy.current || restoring) return false
    busy.current = true
    setAuthPending(true)
    setAuthError('')
    try {
      const origin = serverOrigin(server)
      const { token } = await callTeam<{ token: string }>(origin, '/sessions', {
        method: 'POST', body: { email, password }, signal,
      })
      try {
        const identity = await callTeam<TeamIdentity>(origin, '/me', { token, signal })
        signal?.throwIfAborted()
        const next = { origin, token, ...identity }
        rememberSession(next)
        applySession(next)
        return true
      } catch (error) {
        void callTeam(origin, '/sessions/current', { token, method: 'DELETE' }).catch(() => {})
        throw error
      }
    } catch (error) {
      if (!signal?.aborted) {
        setAuthError(error instanceof TypeError
          ? 'Could not connect. Check the team server address and whether it is running.'
          : errorText(error))
      }
      return false
    } finally {
      busy.current = false
      setAuthPending(false)
    }
  }

  async function signOut() {
    const current = sessionRef.current
    if (!current || busy.current) return
    busy.current = true
    setAuthPending(true)
    setAuthError('')
    try {
      await callTeam(current.origin, '/sessions/current', { token: current.token, method: 'DELETE' })
    } catch (error) {
      if (!(error instanceof TeamError && error.status === 401)) {
        setAuthError('Signed out locally. The team server could not confirm revocation.')
      }
    } finally {
      rememberSession(null)
      applySession(null)
      busy.current = false
      setAuthPending(false)
    }
  }

  return (
    <TeamSessionContext.Provider value={{
      session, restoring, authError, authPending, canSwitchWorkspace, workspaceId, serverOriginHint, setWorkspaceId,
      signIn, signOut, expireSession,
    }}>
      {children}
    </TeamSessionContext.Provider>
  )
}

export function useTeamSession() {
  const value = useContext(TeamSessionContext)
  if (!value) throw new Error('useTeamSession requires TeamSessionProvider')
  return value
}
