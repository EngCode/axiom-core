/**======> Reference By Comment <======
 * ===> 01 - Team Writing Records
 * ===> 02 - Workspace Reads & Writes
 */

import { useEffect, useRef, useState } from 'react'
import { sanitizeSharedRichText } from '@/lib/rich-text'
import { callTeam, errorText, TeamError, type Role, type Session } from './team-api'
import type { FolderKind, FolderRecord } from '@/lib/types'

//=====> Team Writing Records <=====//

export type WritingEntry = {
  id: string
  title: string
  content: string
  tags: string[]
  pinned: boolean
  projectId: string | null
  taskId: string | null
  folderId: string | null
  parentId: string | null
  createdAt: string
  updatedAt: string
  revision: number
}

export type WritingDraft = Pick<WritingEntry, 'title' | 'content' | 'tags' | 'pinned' | 'projectId' | 'taskId' | 'folderId' | 'parentId'>
type WritingData = { role: Role; entries: WritingEntry[]; folders: FolderRecord[] }

function cleanEntry(entry: WritingEntry): WritingEntry {
  return { ...entry, content: sanitizeSharedRichText(entry.content) }
}

function upsert<T extends { id: string }>(records: T[], next: T): T[] {
  return [...records.filter(({ id }) => id !== next.id), next]
}

//=====> Workspace Reads & Writes <=====//

export function useTeamWriting(session: Session, workspaceId: string, kind: FolderKind) {
  const { origin, token } = session
  const path = `/workspaces/${encodeURIComponent(workspaceId)}/writing/${kind}`
  const [data, setData] = useState<WritingData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [pending, setPending] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const requestCount = useRef(0)
  const writing = useRef(false)
  const lifetime = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    return () => controller.abort()
  }, [path, origin, token])

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined

    async function poll() {
      const started = requestCount.current
      try {
        const next = await callTeam<WritingData>(origin, path, { token, signal: controller.signal })
        if (!controller.signal.aborted && started === requestCount.current) {
          setData({ ...next, entries: next.entries.map(cleanEntry) })
          setLoadError('')
        }
      } catch (error) {
        if (!controller.signal.aborted && started === requestCount.current) {
          if (error instanceof TeamError && (error.status === 401 || error.status === 403)) setData(null)
          setLoadError(errorText(error))
        }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 3000)
    }

    void poll()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [origin, path, token, refresh])

  async function write<T>(
    method: 'POST' | 'PATCH' | 'DELETE', route: string, body: object | undefined,
    apply?: (current: WritingData, result: T) => WritingData,
  ) {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || writing.current) return null
    writing.current = true
    requestCount.current++
    setPending(true)
    setActionError('')
    try {
      const result = await callTeam<T>(origin, path + route, { method, token, body, signal })
      if (signal.aborted) return null
      if (apply) setData((current) => current && apply(current, result))
      return result
    } catch (error) {
      if (!signal.aborted) setActionError(errorText(error))
      return null
    } finally {
      if (!signal.aborted) {
        requestCount.current++
        writing.current = false
        setPending(false)
        setRefresh((current) => current + 1)
      }
    }
  }

  return {
    data, pending, loadError, actionError,
    clearError: () => setActionError(''),
    saveEntry: (draft: WritingDraft, entry?: WritingEntry) => write<WritingEntry>(
      entry ? 'PATCH' : 'POST', entry ? '/entries/' + encodeURIComponent(entry.id) : '/entries',
      { ...draft, content: sanitizeSharedRichText(draft.content), revision: entry?.revision },
      (current, result) => ({ ...current, entries: upsert(current.entries, cleanEntry(result)) }),
    ),
    deleteEntry: (entry: WritingEntry) => write<{ changed: boolean }>(
      'DELETE', '/entries/' + encodeURIComponent(entry.id), { revision: entry.revision },
      (current) => ({ ...current, entries: current.entries.filter(({ id }) => id !== entry.id) }),
    ),
    saveFolder: (name: string, parentId: string | null, id?: string) => write<FolderRecord>(
      id ? 'PATCH' : 'POST', id ? '/folders/' + encodeURIComponent(id) : '/folders', { name, parentId },
      (current, result) => ({ ...current, folders: upsert(current.folders, result) }),
    ),
    deleteFolder: (id: string) => write<{ changed: boolean }>('DELETE', '/folders/' + encodeURIComponent(id), undefined),
  }
}
