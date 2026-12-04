/**======> Reference By Comment <======
 * ===> 01 - Workspace Route Memory
 */

export type WorkspaceSide = 'personal' | 'team'

export function isTeamPath(pathname: string) {
  return pathname === '/team' || pathname.startsWith('/team/')
}

export function rememberWorkspaceRoute(side: WorkspaceSide, pathname: string, search: string, hash: string) {
  try {
    const invite = new URLSearchParams(hash.slice(1)).has('invite')
    window.sessionStorage.setItem(`axiom.workspace.last.${side}`, pathname + search + (invite ? '' : hash))
  } catch { /* Navigation remains available when storage is disabled. */ }
}

export function workspaceDestination(side: WorkspaceSide): string {
  try {
    const path = window.sessionStorage.getItem(`axiom.workspace.last.${side}`)
    if (path?.startsWith('/') && !path.startsWith('//') && !path.includes('\\')) {
      const url = new URL(path, window.location.origin)
      if (url.origin === window.location.origin && isTeamPath(url.pathname) === (side === 'team')) {
        return url.pathname + url.search + url.hash
      }
    }
  } catch { /* Use the workspace home. */ }
  return side === 'team' ? '/team' : '/'
}

const PERSONAL_VISIT_KEY = 'axiom.workspace.personal-available'

export function personalWorkspaceVisited() {
  try { return window.sessionStorage.getItem(PERSONAL_VISIT_KEY) === 'true' }
  catch { return false }
}

export function rememberPersonalWorkspace() {
  try { window.sessionStorage.setItem(PERSONAL_VISIT_KEY, 'true') }
  catch { /* Keep capability in memory for this window. */ }
}
