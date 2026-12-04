/**======> Reference By Comment <======
 * ===> 01 - Team Project Milestones
 */

import { useState } from 'react'
import { MilestoneCard } from '@/components/projects/milestone-card'
import { Button, Card, Field, Input, Select } from '@/components/ui'
import { type Session, type Task, type TeamMilestone } from '@/lib/team/team-api'
import { useTeamResource } from '@/lib/team/use-team-resource'

//=====> Team Project Milestones <=====//

type Draft = Pick<TeamMilestone, 'title' | 'dueDate' | 'status' | 'taskIds'> & Partial<Pick<TeamMilestone, 'id' | 'revision'>>
const initial: Draft = { title: '', dueDate: null, status: 'open', taskIds: [] }

export function TeamMilestones({ session, workspaceId, projectId, tasks, canWrite }: {
  session: Session
  workspaceId: string
  projectId: string
  tasks: Task[]
  canWrite: boolean
}) {
  const path = '/workspaces/' + encodeURIComponent(workspaceId) + '/projects/' + encodeURIComponent(projectId) + '/milestones'
  const milestones = useTeamResource<TeamMilestone[]>(session, path)
  const [draft, setDraft] = useState<Draft | null>(null)
  const current = milestones.data?.find(({ id }) => id === draft?.id)

  if (milestones.readError) return <p role="alert" className="text-sm text-danger">{milestones.readError}</p>
  if (!milestones.data) return <p role="status" className="text-sm text-fg-muted">Loading milestones…</p>

  return (
    <div className="space-y-3">
      {canWrite && !draft && <Button size="sm" onClick={() => setDraft(initial)}>New milestone</Button>}
      {canWrite && draft && (
        <Card className="p-4">
          <form className="space-y-3" onSubmit={async (event) => {
            event.preventDefault()
            const saved = await milestones.write(draft.id ? 'PATCH' : 'POST', draft.id ? path + '/' + draft.id : path, draft)
            if (saved) setDraft(null)
          }}>
            <Field label="Milestone title">
              <Input aria-label="Milestone title" maxLength={160} required value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Due date">
                <Input type="date" aria-label="Milestone due date" value={draft.dueDate ?? ''}
                  onChange={(event) => setDraft({ ...draft, dueDate: event.target.value || null })} />
              </Field>
              <Field label="Status">
                <Select aria-label="Milestone status" value={draft.status}
                  onValueChange={(selectedValue) => setDraft({ ...draft, status: selectedValue === 'done' ? 'done' : 'open' })}>
                  <option value="open">Open</option>
                  <option value="done">Done</option>
                </Select>
              </Field>
            </div>
            <Field label="Link task">
              <Select aria-label="Link task to milestone" value="" onValueChange={(selectedValue) => {
                if (selectedValue) setDraft({ ...draft, taskIds: [...draft.taskIds, selectedValue] })
              }}>
                <option value="">Choose a task</option>
                {tasks.filter(({ id }) => !draft.taskIds.includes(id)).map(({ id, key, title }) => (
                  <option key={id} value={id}>{key} · {title}</option>
                ))}
              </Select>
            </Field>
            <div className="flex flex-wrap gap-1">
              {tasks.filter(({ id }) => draft.taskIds.includes(id)).map(({ id, key }) => (
                <Button key={id} size="sm" variant="secondary"
                  onClick={() => setDraft({ ...draft, taskIds: draft.taskIds.filter((taskId) => taskId !== id) })}>
                  Unlink {key}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {current && current.revision !== draft.revision && (
                <Button size="sm" variant="secondary" onClick={() => setDraft(current)}>Reload saved milestone</Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
              <Button size="sm" type="submit" variant="primary" disabled={milestones.pending || !draft.title.trim()}>Save milestone</Button>
            </div>
          </form>
        </Card>
      )}
      {milestones.writeError && <p role="alert" className="text-sm text-danger">{milestones.writeError}</p>}
      {!milestones.data.length && <Card className="p-4 text-xs text-fg-muted">No milestones yet.</Card>}
      {milestones.data.map((milestone) => {
        const linked = tasks.filter(({ id }) => milestone.taskIds.includes(id))
        const done = linked.filter(({ status }) => status === 'done').length
        return (
          <MilestoneCard key={milestone.id} title={<h2>{milestone.title}</h2>} completed={done} total={linked.length}
            details={<>
              <span>{milestone.status === 'done' ? 'Done' : 'Open'}</span>
              {milestone.dueDate && <span>Due {milestone.dueDate}</span>}
            </>}
            actions={canWrite && <div className="flex gap-1">
              <Button size="sm" variant="secondary" onClick={() => setDraft(milestone)}>Edit milestone</Button>
              <Button size="sm" variant="ghost" disabled={milestones.pending} onClick={async () => {
                if (window.confirm('Delete milestone “' + milestone.title + '”?') &&
                  await milestones.write('DELETE', path + '/' + milestone.id, { revision: milestone.revision }) &&
                  draft?.id === milestone.id) setDraft(null)
              }}>Delete milestone</Button>
            </div>}
          >
            {!!linked.length && <p className="text-xs text-fg-subtle">{linked.map(({ key }) => key).join(' · ')}</p>}
          </MilestoneCard>
        )
      })}
    </div>
  )
}
