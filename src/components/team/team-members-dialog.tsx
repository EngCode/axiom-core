/**======> Reference By Comment <======
 * ===> 01 - Team Members Dialog
 */

import { useState, type ReactNode } from 'react'
import { Button, Card, Modal, Select } from '@/components/ui'
import type { Member, Role } from '@/lib/team/team-api'
import { ROLES } from '@/lib/team/team-workflow'

//=====> Team Members Dialog <=====//

interface TeamMembersDialogProps {
  members: Member[]
  accountId: string
  pending: boolean
  onRoleChange: (id: string, role: Role) => Promise<boolean>
  onRemove: (id: string) => Promise<boolean>
  invitations?: ReactNode
  onClose: () => void
}

export function TeamMembersDialog({ members, accountId, pending, onRoleChange, onRemove, invitations, onClose }: TeamMembersDialogProps) {
  const [remove, setRemove] = useState<Member | null>(null)
  return (
    <Modal open label="Workspace members" onClose={onClose}>
      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">Members</h2>
        <ul className="divide-y divide-line">
          {members.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-32 flex-1 text-sm">
                {member.name}
                <span className="block text-xs text-fg-muted">{member.email}</span>
              </div>
              {member.id === accountId ? (
                <span className="text-xs text-fg-muted">Admin · You</span>
              ) : (
                <>
                  <Select aria-label={`Role for ${member.name}`} controlSize="sm" className="w-28" value={member.role} disabled={pending} onValueChange={(selectedValue) => {
                    void onRoleChange(member.id, selectedValue as Role)
                  }}>
                    {Object.entries(ROLES).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
                  </Select>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => setRemove(member)}>Remove</Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {remove && (
          <div className="space-y-2 rounded-control border border-line p-3">
            <p className="text-sm">Remove {remove.name} from this workspace?</p>
            <div className="flex gap-2">
              <Button size="sm" variant="danger" disabled={pending} onClick={async () => {
                if (await onRemove(remove.id)) setRemove(null)
              }}>Confirm removal</Button>
              <Button size="sm" variant="ghost" onClick={() => setRemove(null)}>Cancel</Button>
            </div>
          </div>
        )}
        {invitations}
      </Card>
    </Modal>
  )
}
