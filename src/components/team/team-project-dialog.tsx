/**======> Reference By Comment <======
 * ===> 01 - Team Project Dialog
 */

import { useState } from 'react'
import { FolderKanban } from 'lucide-react'
import { ProjectColorField, ProjectFields } from '@/components/projects/project-fields'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { PROJECT_STATUS_META } from '@/lib/meta'
import type { TeamProject } from '@/lib/team/team-api'
import type { TeamProjectDraft } from '@/lib/team/use-team-workspace'

//=====> Team Project Dialog <=====//

interface TeamProjectDialogProps {
  project?: TeamProject
  pending: boolean
  error: string
  onSave: (draft: TeamProjectDraft) => Promise<boolean>
  onClose: () => void
}

export function TeamProjectDialog({ project, pending, error, onSave, onClose }: TeamProjectDialogProps) {
  const [projectName, setProjectName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [targetDate, setTargetDate] = useState(project?.targetDate ?? '')
  const [color, setColor] = useState<TeamProject['color']>(project?.color ?? 'violet')
  const [status, setStatus] = useState<TeamProject['status']>(project?.status ?? 'active')
  const [revision, setRevision] = useState(project?.revision)
  const label = project ? 'Edit shared project' : 'New shared project'
  return (
    <Modal open label={label} onClose={onClose}>
      <form className="space-y-4 p-5" onSubmit={async (event) => {
        event.preventDefault()
        if (await onSave({ id: project?.id, revision, name: projectName, description, targetDate: targetDate || null, color, status })) onClose()
      }}>
        <h2 className="flex items-center gap-2 text-base font-semibold"><FolderKanban className="size-4" /> {label}</h2>
        <ProjectFields name={projectName} description={description}
          onNameChange={setProjectName} onDescriptionChange={setDescription} plainBrief />
        <div className="grid gap-3 sm:grid-cols-2">
          <ProjectColorField color={color} onChange={setColor} />
          <Field label="Target date">
            <Input type="date" aria-label="Target date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
          </Field>
        </div>
        {project && <Field label="Status">
          <Select aria-label="Project status" value={status} onValueChange={(value) => setStatus(value as TeamProject['status'])}>
            {(Object.keys(PROJECT_STATUS_META) as TeamProject['status'][]).map((option) => (
              <option key={option} value={option}>{PROJECT_STATUS_META[option].label}</option>
            ))}
          </Select>
        </Field>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          {project && project.revision !== revision && <Button size="sm" onClick={() => {
            setProjectName(project.name)
            setDescription(project.description)
            setTargetDate(project.targetDate ?? '')
            setColor(project.color)
            setStatus(project.status)
            setRevision(project.revision)
          }}>Reload saved project</Button>}
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" variant="primary" disabled={pending || !projectName.trim()}>
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
