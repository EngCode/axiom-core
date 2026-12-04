/**======> Reference By Comment <======
 * ===> 01 - Manage Invitations
 * ===> 02 - Join an Invited Workspace
 */

import { useState } from 'react'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { callTeam, errorText, type Role, type Session } from '@/lib/team/team-api'
import { useTeamResource } from '@/lib/team/use-team-resource'
import { ROLES } from '@/lib/team/team-workflow'

type Invitation = { id: string; email: string; role: Role; expiresAt: number }

//=====> Manage Invitations <=====//

export function TeamInvitations({ session, workspaceId }: { session: Session; workspaceId: string }) {
  const path = `/workspaces/${encodeURIComponent(workspaceId)}/invitations`
  const invites = useTeamResource<Invitation[]>(session, path)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('member')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  async function invite() {
    if (creating) return
    setCreating(true)
    setUrl('')
    setError('')
    try {
      const result = await callTeam<{ url: string }>(session.origin, path, {
        token: session.token, method: 'POST', body: { email, role },
      })
      setUrl(result.url)
      setEmail('')
    } catch (error) {
      setError(errorText(error))
    } finally {
      setCreating(false)
    }
  }

  return (
    <section className="space-y-2 border-t border-line pt-3">
      <h3 className="text-sm font-medium">Invitations</h3>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void invite() }}>
        <Field label="Email">
          <Input aria-label="Invite email" required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Role">
          <Select aria-label="Invite role" value={role} onValueChange={(selectedValue) => setRole(selectedValue as Role)}>
            {Object.entries(ROLES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </Select>
        </Field>
        <Button size="sm" type="submit" disabled={creating || !email.trim()}>Create invitation</Button>
      </form>
      {url && <Field label="Invitation link">
        <Input aria-label="Invitation link" value={url} readOnly onFocus={(event) => event.currentTarget.select()} />
      </Field>}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <PendingInvitations invites={invites.data} error={invites.readError || invites.writeError}
        busy={invites.pending} onRemove={(id) => {
          setUrl('')
          void invites.write('DELETE', path + '/' + encodeURIComponent(id))
        }} />
    </section>
  )
}

function PendingInvitations({ invites, error, busy, onRemove }: {
  invites: Invitation[] | null
  error: string
  busy: boolean
  onRemove: (id: string) => void
}) {
  if (error) return <p role="alert" className="text-xs text-danger">{error}</p>
  return (
    <ul className="divide-y divide-line">
      {invites?.map((invite) => (
        <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
          <span>{invite.email} · {ROLES[invite.role]} · {new Date(invite.expiresAt).toLocaleDateString()}</span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onRemove(invite.id)}>Revoke invitation</Button>
        </li>
      ))}
    </ul>
  )
}

//=====> Join an Invited Workspace <=====//

export function TeamInviteClaim({ token, origin, onClaimed, onClose }: {
  token: string
  origin: string
  onClaimed: (email: string, password: string) => Promise<boolean>
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function accept() {
    setPending(true)
    setError('')
    try {
      const { email } = await callTeam<{ email: string }>(origin, '/invitations/accept', {
        method: 'POST', body: { token, name, password },
      })
      await onClaimed(email, password)
      onClose()
    } catch (error) {
      setError(errorText(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal open label="Join Team workspace" onClose={() => { if (!pending) onClose() }}>
      <form className="space-y-3 p-4" onSubmit={(event) => { event.preventDefault(); void accept() }}>
        <h2 className="text-base font-semibold">Join Team workspace</h2>
        <Field label="Name for a new account">
          <Input aria-label="Name for a new account" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Password">
          <Input aria-label="Invitation password" required autoComplete="new-password" type="password"
            minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        <p className="text-xs text-fg-muted">Use your existing password if you already have an account on this server.</p>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button size="sm" variant="primary" type="submit" disabled={pending || password.length < 12}>Join workspace</Button>
        </div>
      </form>
    </Modal>
  )
}
