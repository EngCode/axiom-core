/**======> Reference By Comment <======
 * ===> 01 - Team Project Milestones
 */

import { useState } from 'react'
import { MilestoneEditor, type MilestoneDraft } from '@/components/projects/milestone-editor'
import { MilestoneRoadmap } from '@/components/projects/milestone-roadmap'
import { Button } from '@/components/ui'
import type { Session, Task, TeamMilestone } from '@/lib/team/team-api'
import { useTeamResource } from '@/lib/team/use-team-resource'
import { TeamActivityPanel } from './team-activity'

//=====> Team Project Milestones <=====//

type Draft = MilestoneDraft & { revision?: number }
const INITIAL_DRAFT: Draft = { title: '', dueDate: null, status: 'open', taskIds: [] }

export function TeamMilestones({ session, workspaceId, projectId, tasks, canWrite, onOpenTask }: {
  session: Session
  workspaceId: string
  projectId: string
  tasks: Task[]
  canWrite: boolean
  onOpenTask: (task: Task) => void
}) {
  const path = '/workspaces/' + encodeURIComponent(workspaceId) + '/projects/' + encodeURIComponent(projectId) + '/milestones'
  const milestones = useTeamResource<TeamMilestone[]>(session, path)
  const [draft, setDraft] = useState<Draft | null>(null)
  const current = milestones.data?.find(({ id }) => id === draft?.id)

  if (milestones.readError) return <p role="alert" className="text-sm text-danger">{milestones.readError}</p>
  if (!milestones.data) return <p role="status" className="text-sm text-fg-muted">Loading milestones…</p>

  function editMilestone(id: string) {
    const entry = milestones.data?.find((milestone) => milestone.id === id)
    if (entry) setDraft(entry)
  }

  async function saveMilestone() {
    if (!canWrite || !draft || milestones.pending) return
    const saved = await milestones.write(draft.id ? 'PATCH' : 'POST', draft.id ? path + '/' + draft.id : path, draft)
    if (saved) setDraft(null)
  }

  async function removeMilestone() {
    if (!canWrite || !draft?.id || milestones.pending || !window.confirm(`Delete milestone “${draft.title}”?`)) return
    const removed = await milestones.write('DELETE', path + '/' + draft.id, { revision: draft.revision })
    if (removed) setDraft(null)
  }

  async function toggleMilestone(id: string) {
    if (!canWrite || milestones.pending) return
    const entry = milestones.data?.find((milestone) => milestone.id === id)
    if (entry) await milestones.write('PATCH', path + '/' + entry.id, { ...entry, status: entry.status === 'done' ? 'open' : 'done' })
  }

  return (
    <>
      <MilestoneRoadmap
        milestones={milestones.data.map((milestone) => ({
          ...milestone, tasks: tasks.filter(({ id }) => milestone.taskIds.includes(id)),
        }))}
        activity={<TeamActivityPanel session={session} workspaceId={workspaceId} kind="projects" id={projectId} limit={5} />}
        activityPath="?tab=activity"
        onCreate={canWrite ? () => setDraft(INITIAL_DRAFT) : undefined}
        onEdit={canWrite ? editMilestone : undefined}
        onToggle={canWrite ? toggleMilestone : undefined}
        onOpenTask={(id) => {
          const task = tasks.find((entry) => entry.id === id)
          if (task) onOpenTask(task)
        }}
      />
      {milestones.writeError && !draft && <p role="alert" className="text-sm text-danger">{milestones.writeError}</p>}
      {canWrite && draft && (
        <MilestoneEditor draft={draft} tasks={tasks} pending={milestones.pending} onChange={setDraft}
          onClose={() => setDraft(null)} onSave={() => void saveMilestone()}
          onDelete={draft.id ? () => void removeMilestone() : undefined}>
          {milestones.writeError && <p role="alert" className="text-sm text-danger">{milestones.writeError}</p>}
          {current && current.revision !== draft.revision && (
            <Button size="sm" variant="secondary" onClick={() => setDraft(current)}>Reload saved milestone</Button>
          )}
        </MilestoneEditor>
      )}
    </>
  )
}
