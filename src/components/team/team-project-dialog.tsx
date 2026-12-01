/**======> Reference By Comment <======
 * ===> 01 - Team Project Dialog
 */

import { useState } from 'react'
import { FolderKanban } from 'lucide-react'
import { ProjectFields } from '@/components/projects/project-fields'
import { Button, Field, Input, Modal } from '@/components/ui'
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
  const [revision, setRevision] = useState(project?.revision)
  const label = project ? 'Edit shared project' : 'New shared project'
  return (
    <Modal open label={label} onClose={onClose}>
      <form className="space-y-4 p-5" onSubmit={async (event) => {
        event.preventDefault()
        if (await onSave({ id: project?.id, revision, name: projectName, description, targetDate: targetDate || null })) onClose()
      }}>
        <h2 className="flex items-center gap-2 text-base font-semibold"><FolderKanban className="size-4" /> {label}</h2>
        <ProjectFields name={projectName} description={description}
          onNameChange={setProjectName} onDescriptionChange={setDescription} plainBrief />
        <Field label="Target date">
          <Input type="date" aria-label="Target date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
        </Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          {project && project.revision !== revision && <Button size="sm" onClick={() => {
            setProjectName(project.name)
            setDescription(project.description)
            setTargetDate(project.targetDate ?? '')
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
