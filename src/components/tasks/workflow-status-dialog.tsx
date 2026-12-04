/**======> Reference By Comment <======
 * ===> 01 - Shared Workflow Status Editor
 */

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { STATUS_META } from '@/lib/meta'
import type { Status, WorkflowStatus } from '@/lib/types'

//=====> Shared Workflow Status Editor <=====//

interface WorkflowStatusDialogProps {
  customStatuses: WorkflowStatus[]
  roles: Status[]
  pending?: boolean
  error?: string
  maxLabelLength?: number
  onSave: (status: WorkflowStatus) => boolean | Promise<boolean>
  onRemove: (id: string) => boolean | Promise<boolean>
  onClose: () => void
}

export function WorkflowStatusDialog({
  customStatuses, roles, pending, error, maxLabelLength, onSave, onRemove, onClose,
}: WorkflowStatusDialogProps) {
  const [draft, setDraft] = useState<WorkflowStatus>({ id: '', label: '', role: 'in_progress' })
  const [confirmRemove, setConfirmRemove] = useState(false)
  const stored = customStatuses.find(({ id }) => id === draft.id)
  const label = draft.label.trim()
  const taken = [
    ...customStatuses.filter(({ id }) => id !== draft.id).map((status) => status.label),
    ...roles.map((role) => STATUS_META[role].label),
  ].some((candidate) => candidate.toLowerCase() === label.toLowerCase())
  const canSave = !pending && !confirmRemove && !!label && !taken

  return (
    <Modal open label="Manage task statuses" onClose={onClose}>
      <form onSubmit={async (event) => {
        event.preventDefault()
        if (canSave && await onSave({ ...draft, label })) onClose()
      }}>
        <div className="space-y-3 px-5 pt-5 pb-4">
          <h2 className="text-[15px] font-semibold text-fg">Manage statuses</h2>
          <Field label="Custom status">
            <Select aria-label="Status to edit" value={draft.id} disabled={pending} onValueChange={(selectedValue) => {
              const existing = customStatuses.find(({ id }) => id === selectedValue)
              setDraft(existing ?? { id: '', label: '', role: 'in_progress' })
              setConfirmRemove(false)
            }}>
              <option value="">Add status</option>
              {customStatuses.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}
            </Select>
          </Field>
          <Field label="Name">
            <Input aria-label="Status name" maxLength={maxLabelLength} required value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
          </Field>
          <Field label="Workflow role">
            <Select aria-label="Workflow role" disabled={!!stored || pending} value={draft.role}
              onValueChange={(selectedValue) => setDraft({ ...draft, role: selectedValue as Status })}>
              {roles.map((role) => <option key={role} value={role}>{STATUS_META[role].label}</option>)}
            </Select>
          </Field>
          {confirmRemove && stored && (
            <p role="status" className="rounded-control border border-danger/25 bg-danger/10 p-2.5 text-[12px] text-fg">
              Remove {stored.label}? Its tasks will move to {STATUS_META[stored.role].label} and keep their completion state.
            </p>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-4 py-3">
          {stored && <Button size="sm" variant="danger" className="me-auto" disabled={pending} onClick={async () => {
            if (!confirmRemove) setConfirmRemove(true)
            else if (await onRemove(stored.id)) onClose()
          }}>
            <Trash2 className="size-3.5" />
            {confirmRemove ? 'Confirm removal' : 'Remove status'}
          </Button>}
          <Button size="sm" variant="ghost" onClick={confirmRemove ? () => setConfirmRemove(false) : onClose}>Cancel</Button>
          <Button type="submit" size="sm" variant="primary" disabled={!canSave}>Save status</Button>
        </div>
      </form>
    </Modal>
  )
}
