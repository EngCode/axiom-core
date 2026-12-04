/**======> Reference By Comment <======
 * ===> 01 - Personal Project Milestones
 */

import { useState } from 'react'
import { ActivityTimeline } from '@/components/activity/activity-timeline'
import { useApp } from '@/lib/store'
import { useUI } from '@/lib/ui'
import { MilestoneEditor, type MilestoneDraft } from './milestone-editor'
import { MilestoneRoadmap } from './milestone-roadmap'

//=====> Personal Project Milestones <=====//

export function ProjectMilestones({ projectId }: { projectId: string }) {
  const { state, addMilestone, updateMilestone, deleteMilestone, toggleMilestone } = useApp()
  const { openIssueDialog } = useUI()
  const [draft, setDraft] = useState<MilestoneDraft | null>(null)
  const milestones = state.milestones.filter((milestone) => milestone.projectId === projectId)
  const issues = state.issues.filter((issue) => issue.projectId === projectId)
  const entries = state.history.filter((entry) => entry.projectIds.includes(projectId)).slice(0, 5)

  function editMilestone(id: string) {
    const milestone = milestones.find((entry) => entry.id === id)
    if (!milestone) return
    const { title, description, dueDate, status, issueIds } = milestone
    setDraft({ id, title, description, dueDate, status, taskIds: issueIds })
  }

  function saveMilestone() {
    if (!draft?.title.trim()) return
    const fields = {
      title: draft.title.trim(), description: draft.description?.trim() ?? '', dueDate: draft.dueDate,
      status: draft.status, issueIds: draft.taskIds,
    }
    if (draft.id) updateMilestone(draft.id, fields)
    else addMilestone({ ...fields, projectId })
    setDraft(null)
  }

  function removeMilestone() {
    if (!draft?.id || !window.confirm(`Delete milestone “${draft.title}”?`)) return
    deleteMilestone(draft.id)
    setDraft(null)
  }

  return (
    <>
      <MilestoneRoadmap
        milestones={milestones.map((milestone) => ({
          ...milestone, tasks: issues.filter(({ id }) => milestone.issueIds.includes(id)),
        }))}
        activity={<ActivityTimeline entries={entries} showSubject />}
        activityPath="?tab=history"
        onCreate={() => setDraft({ title: '', description: '', dueDate: null, status: 'open', taskIds: [] })}
        onEdit={editMilestone}
        onToggle={toggleMilestone}
        onOpenTask={(issueId) => openIssueDialog({ issueId })}
      />
      {draft && (
        <MilestoneEditor draft={draft} tasks={issues} onChange={setDraft} onClose={() => setDraft(null)}
          onSave={saveMilestone} onDelete={draft.id ? removeMilestone : undefined} />
      )}
    </>
  )
}
