/**======> Reference By Comment <======
 * ===> 01 - Shared Resource Refresh
 */

import { useEffect, useState } from 'react'
import { callTeam, errorText, type Session } from './team-api'

//=====> Shared Resource Refresh <=====//

export function useTeamResource<T>(session: Session, path: string) {
  const [data, setData] = useState<T | null>(null)
  const [readError, setReadError] = useState('')
  const [writeError, setWriteError] = useState('')
  const [pending, setPending] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    async function refresh() {
      try {
        const next = await callTeam<T>(session.origin, path, { token: session.token, signal: controller.signal })
        if (!controller.signal.aborted) {
          setData(next)
          setReadError('')
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setReadError(errorText(error))
          setData(null)
        }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(refresh, 3000)
    }
    void refresh()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [session, path, revision])

  async function write(method: 'POST' | 'PATCH' | 'DELETE', endpoint: string, body?: object) {
    setPending(true)
    setWriteError('')
    try {
      await callTeam(session.origin, endpoint, { token: session.token, method, body })
      return true
    } catch (error) {
      setWriteError(errorText(error))
      return false
    } finally {
      setRevision((value) => value + 1)
      setPending(false)
    }
  }

  return { data, readError, writeError, pending, write }
}
