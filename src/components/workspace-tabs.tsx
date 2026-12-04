/**======> Reference By Comment <======
 * ===> 01 - Workspace Tabs
 */

import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { House, Users } from 'lucide-react'

import { TeamSignInDialog } from '@/components/team/team-sign-in-dialog'
import { useTeamSession } from '@/lib/team/team-session'
import { isTeamPath, rememberWorkspaceRoute, workspaceDestination, type WorkspaceSide } from '@/lib/team/workspace-navigation'
import { cn } from '@/lib/utils'

export function WorkspaceTabs({ team, collapsed }: { team: boolean; collapsed: boolean }) {
  const { session, restoring } = useTeamSession()
  const [signInOpen, setSignInOpen] = useState(false)
  const focusSwitch = useRef<HTMLDivElement>(null)
  const teamTab = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!location.state?.focusWorkspaceTabs) return
    focusSwitch.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }, [location.key, location.state])

  function switchTo(side: WorkspaceSide, keyboard = false) {
    const { pathname, search, hash } = window.location
    const current = isTeamPath(pathname) ? 'team' : 'personal'
    if (current === 'personal' || session) rememberWorkspaceRoute(current, pathname, search, hash)
    navigate(workspaceDestination(side), { state: { focusWorkspaceTabs: keyboard } })
  }

  return (
    <div className="px-2 pt-0.5 pb-1">
      <SegmentedControl
        ref={focusSwitch}
        data-axiom-control=""
        className={cn('workspace-tabs', collapsed && 'workspace-tabs-collapsed')}
        aria-label="Workspace"
        value={team ? 'team' : 'personal'}
        onValueChange={(next, details) => {
          if (next === 'team' && !session) {
            details.cancel()
            if (!restoring) setSignInOpen(true)
          } else if (next === 'personal' || next === 'team') {
            switchTo(next, details.source === 'keyboard')
          }
        }}
      >
        <SegmentedControlItem value="personal" data-axiom-control="" className="workspace-tab" aria-label="Personal workspace" title="Personal workspace">
          <House aria-hidden="true" className="size-3.5 shrink-0" />
          <span>Personal</span>
        </SegmentedControlItem>
        <SegmentedControlItem ref={teamTab} value="team" data-axiom-control="" className="workspace-tab" aria-label="Team workspace"
          aria-haspopup={!team && !session ? 'dialog' : undefined} aria-expanded={!team && !session ? signInOpen : undefined}
          disabled={restoring && !team} title="Team workspace">
          <Users aria-hidden="true" className="size-3.5 shrink-0" />
          <span>Team</span>
        </SegmentedControlItem>
      </SegmentedControl>
      {signInOpen && (
        <TeamSignInDialog onClose={() => setSignInOpen(false)} returnFocus={() => teamTab.current} onSignedIn={() => {
          setSignInOpen(false)
          switchTo('team')
        }} />
      )}
    </div>
  )
}
