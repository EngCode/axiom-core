/**======> Reference By Comment <======
 * ===> 01 - Personal Project Milestones
 */

import { CheckCircle2, Circle, Flag, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button, Card, EmptyState, IconButton, Input, Progress } from '@/components/ui'
import { useApp } from '@/lib/store'

//=====> Personal Project Milestones <=====//

export function ProjectMilestones({ projectId }: { projectId: string }) {
  //===> Read & Mutate <===//
  const { state, addMilestone, updateMilestone, deleteMilestone, toggleMilestone } = useApp()
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')

  const milestones = state.milestones.filter((milestone) => milestone.projectId === projectId)
  const issues = state.issues.filter((issue) => issue.projectId === projectId)

  //===> Create <===//
  function createMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return
    addMilestone({ projectId, title, dueDate: dueDate || null })
    setTitle('')
    setDueDate('')
  }

  //===> Delete <===//
  function removeMilestone(id: string, name: string) {
    if (!window.confirm(`Delete milestone “${name}”?`)) return
    deleteMilestone(id)
  }

  //===> Render Tab <===//
  return (
    <div className="space-y-3">
      <Card>
        <form onSubmit={createMilestone} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
              New milestone
            </label>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Documents and milestones"
              className="mt-1"
            />
          </div>
          <div className="sm:w-40">
            <label className="text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
              Due
            </label>
            <Input
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-1"
            />
          </div>
          <Button type="submit" variant="primary" size="sm" disabled={!title.trim()}>
            <Plus className="size-3.5" />
            Add
          </Button>
        </form>
      </Card>

      {milestones.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Flag className="size-4" />}
            title="No milestones yet"
            description="A milestone is a checkpoint with a due date and a rollup of linked issues."
          />
        </Card>
      ) : (
        milestones.map((milestone) => {
          const linked = issues.filter((issue) => milestone.issueIds.includes(issue.id))
          const done = linked.filter((issue) => issue.status === 'done').length
          const percent = linked.length === 0 ? 0 : Math.round((done / linked.length) * 100)
          const unlinked = issues.filter((issue) => !milestone.issueIds.includes(issue.id))

          return (
            <Card key={milestone.id} className="p-4">
              <div className="flex items-start gap-2.5">
                <button
                  type="button"
                  aria-label={milestone.status === 'done' ? 'Reopen milestone' : 'Complete milestone'}
                  onClick={() => toggleMilestone(milestone.id)}
                  className="mt-0.5 grid size-5 shrink-0 place-items-center rounded transition-colors hover:bg-surface-3"
                >
                  {milestone.status === 'done' ? (
                    <CheckCircle2 className="size-[15px] text-accent" />
                  ) : (
                    <Circle className="size-[15px] text-fg-subtle" />
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start gap-2">
                    <input
                      value={milestone.title}
                      onChange={(event) =>
                        updateMilestone(milestone.id, { title: event.target.value })
                      }
                      aria-label="Milestone title"
                      className={`min-w-0 flex-1 bg-transparent text-[13.5px] font-medium outline-none ${
                        milestone.status === 'done'
                          ? 'text-fg-subtle line-through decoration-fg-subtle/40'
                          : 'text-fg'
                      }`}
                    />
                    <IconButton
                      label="Delete milestone"
                      className="text-danger hover:bg-danger/10"
                      onClick={() => removeMilestone(milestone.id, milestone.title)}
                    >
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </div>

                  {milestone.description ? (
                    <p className="text-[11px] leading-5 text-fg-muted">{milestone.description}</p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-fg-subtle">
                    <label className="inline-flex items-center gap-1.5">
                      Due
                      <input
                        type="date"
                        value={milestone.dueDate ?? ''}
                        onChange={(event) =>
                          updateMilestone(milestone.id, { dueDate: event.target.value || null })
                        }
                        className="h-6 rounded border border-line bg-surface-2 px-1 text-[10.5px] text-fg-muted outline-none"
                      />
                    </label>
                    <span>
                      {done}/{linked.length} issues · {percent}%
                    </span>
                  </div>

                  <Progress value={percent} />

                  {linked.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {linked.map((issue) => (
                        <span
                          key={issue.id}
                          className="inline-flex items-center gap-1 rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-muted"
                        >
                          <span className="font-mono text-[9.5px] text-fg-subtle">{issue.key}</span>
                          <button
                            type="button"
                            aria-label={`Unlink ${issue.key}`}
                            onClick={() =>
                              updateMilestone(milestone.id, {
                                issueIds: milestone.issueIds.filter((id) => id !== issue.id),
                              })
                            }
                            className="text-fg-subtle transition-colors hover:text-danger"
                          >
                            <X className="size-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {unlinked.length > 0 ? (
                    <select
                      value=""
                      onChange={(event) => {
                        if (!event.target.value) return
                        updateMilestone(milestone.id, {
                          issueIds: [...milestone.issueIds, event.target.value],
                        })
                      }}
                      aria-label="Link issue to milestone"
                      className="h-7 max-w-[240px] rounded-control border border-line bg-surface-2 px-1.5 text-[10.5px] text-fg-muted outline-none"
                    >
                      <option value="">Link an issue…</option>
                      {unlinked.map((issue) => (
                        <option key={issue.id} value={issue.id}>
                          {issue.key} · {issue.title}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>
            </Card>
          )
        })
      )}
    </div>
  )
}
