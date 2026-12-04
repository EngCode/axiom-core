/**======> Reference By Comment <======
 * ===> 01 - Types & Context
 * ===> 02 - Provider & Shortcuts
 * ===> 03 - UI Hook
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { useLocation } from 'react-router-dom'

import type { Status } from './types'
import { isEditableTarget } from './utils'

export interface IssueDialogConfig {
  issueId?: string | null
  status?: Status
  workflowStatusId?: string
  projectId?: string | null
  dueDate?: string
}

interface IssueDialogState {
  open: boolean
  issueId: string | null
  status?: Status
  workflowStatusId?: string
  projectId?: string | null
  dueDate?: string
}

//=====> Provider & Shortcuts <=====//

interface UIContextValue {
  paletteQuery: string | null
  openPalette: (query?: string) => void
  setPaletteQuery: (query: string) => void
  closePalette: () => void
  issueDialog: IssueDialogState
  openIssueDialog: (config?: IssueDialogConfig) => void
  closeIssueDialog: () => void
}

const UIContext = createContext<UIContextValue | null>(null)

const CLOSED_DIALOG: IssueDialogState = { open: false, issueId: null }

export const PALETTE_SHORTCUT = typeof navigator !== 'undefined' && /Macintosh|iPad|iPhone/.test(navigator.userAgent)
  ? '⌘K'
  : 'Ctrl K'

//=====> UI Hook <=====//

export function UIProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const teamMode = pathname === '/team' || pathname.startsWith('/team/')
  const [paletteQuery, setPaletteQuery] = useState<string | null>(null)
  const [issueDialog, setIssueDialog] = useState<IssueDialogState>(CLOSED_DIALOG)

  const openPalette = useCallback((query = '') => setPaletteQuery(query), [])
  const closePalette = useCallback(() => setPaletteQuery(null), [])

  const openIssueDialog = useCallback((config?: IssueDialogConfig) => {
    setIssueDialog({
      open: true,
      issueId: config?.issueId ?? null,
      status: config?.status,
      workflowStatusId: config?.workflowStatusId,
      projectId: config?.projectId,
      dueDate: config?.dueDate,
    })
  }, [])

  const closeIssueDialog = useCallback(() => setIssueDialog(CLOSED_DIALOG), [])

  useEffect(() => {
    if (teamMode) {
      setPaletteQuery(null)
      setIssueDialog(CLOSED_DIALOG)
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      const modifier = event.metaKey || event.ctrlKey
      if (modifier && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteQuery((query) => query === null ? '' : null)
        return
      }
      if (modifier && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        setIssueDialog((current) =>
          current.open ? current : { open: true, issueId: null },
        )
        return
      }
      if (event.key === 'c' && !modifier && !isEditableTarget(event.target)) {
        const target = event.target as HTMLElement | null
        if (target?.dataset?.shortcuts === 'off') return
        event.preventDefault()
        setIssueDialog((current) =>
          current.open ? current : { open: true, issueId: null },
        )
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [teamMode])

  const value = useMemo<UIContextValue>(
    () => ({
      paletteQuery,
      openPalette,
      setPaletteQuery,
      closePalette,
      issueDialog,
      openIssueDialog,
      closeIssueDialog,
    }),
    [
      paletteQuery,
      openPalette,
      closePalette,
      issueDialog,
      openIssueDialog,
      closeIssueDialog,
    ],
  )

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

export function useUI() {
  const context = useContext(UIContext)
  if (!context) throw new Error('useUI must be used inside <UIProvider>')
  return context
}
