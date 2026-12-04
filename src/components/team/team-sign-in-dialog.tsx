/**======> Reference By Comment <======
 * ===> 01 - Team Sign-in Dialog
 */

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Users } from 'lucide-react'
import { Button, Field, Input, Modal } from '@/components/ui'
import { PILOT_ORIGIN } from '@/lib/team/team-api'
import { useTeamSession } from '@/lib/team/team-session'

export function TeamSignInDialog({ onClose, onSignedIn, returnFocus }: {
  onClose: () => void
  onSignedIn: () => void
  returnFocus: () => HTMLElement | null | undefined
}) {
  const { signIn, authError, authPending, canSwitchWorkspace, serverOriginHint } = useTeamSession()
  const [server, setServer] = useState(() => serverOriginHint || (canSwitchWorkspace ? PILOT_ORIGIN : window.location.origin))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  function close() {
    request.current?.abort()
    onClose()
    window.requestAnimationFrame(() => returnFocus()?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (authPending || request.current) return
    const controller = new AbortController()
    request.current = controller
    const signedIn = await signIn(server, email, password, controller.signal)
    request.current = null
    if (signedIn && !controller.signal.aborted) onSignedIn()
  }

  return (
    <Modal open label="Sign in to Team" onClose={close} className="team-sign-in max-w-[420px]">
      <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
        <header>
          <div className="mb-3 grid size-10 place-items-center rounded-[13px] border border-line bg-accent-soft text-accent">
            <Users aria-hidden="true" className="size-5" />
          </div>
          <h2 className="text-[21px] font-semibold tracking-tight text-fg">Sign in to Team</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-fg-muted">Connect to the server that hosts your shared workspace.</p>
        </header>
        <Field label="Team server">
          <Input aria-label="Team server" type="url" required value={server}
            onChange={(event) => setServer(event.target.value)} />
        </Field>
        <Field label="Email">
          <Input autoFocus aria-label="Email" type="email" autoComplete="username" required value={email}
            onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Password">
          <Input aria-label="Password" type="password" autoComplete="current-password" required value={password}
            onChange={(event) => setPassword(event.target.value)} />
        </Field>
        {authError && <p role="alert" className="rounded-control border border-danger/25 bg-danger-soft px-3 py-2 text-[12px] text-danger">{authError}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={authPending}>
            {authPending ? 'Signing in…' : 'Sign in'}
            <ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
          </Button>
        </div>
      </form>
    </Modal>
  )
}
