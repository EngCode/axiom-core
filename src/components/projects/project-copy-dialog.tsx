/**======> Reference By Comment <======
 * ===> 01 - Review and Copy to Team
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { COPY_TASK_LIMIT, copyProjectToTeam, projectCopyBrief, projectCopyDestinations, projectCopyTasks } from '@/lib/team/project-copy'
import { errorText, savedSession, type Session } from '@/lib/team/team-api'
import type { AppState, Project } from '@/lib/types'
import { uid } from '@/lib/utils'

//=====> Review and Copy to Team <=====//

export function ProjectCopyDialog({ project, state, onClose }: { project: Project; state: AppState; onClose: () => void }) {
  const [connection] = useState(savedSession)
  const [destinations, setDestinations] = useState<Session['workspaces'] | null>(null)
  const [workspace, setWorkspace] = useState('')
  const [selected, setSelected] = useState(() => new Set<string>())
  const [name, setName] = useState(project.name)
  const [brief, setBrief] = useState(() => projectCopyBrief(project))
  const [includeBrief, setIncludeBrief] = useState(false)
  const [includeDetails, setIncludeDetails] = useState(false)
  const [operationId, setOperationId] = useState(uid)
  const [pending, setPending] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<{ taskCount: number } | null>(null)
  const tasks = state.issues.filter(({ projectId }) => projectId === project.id)
  const destination = destinations?.find(({ id }) => id === workspace)

  useEffect(() => {
    if (!connection) return
    const controller = new AbortController()
    void projectCopyDestinations(connection, controller.signal).then((options) => {
      if (!controller.signal.aborted) {
        setDestinations(options)
        setWorkspace(options.length === 1 ? options[0].id : '')
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(errorText(error))
    })
    return () => controller.abort()
  }, [connection])

  function changePreview(action: () => void) {
    action()
    setOperationId(uid())
    setError('')
  }

  function toggleTask(id: string) {
    changePreview(() => setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else if (next.size < COPY_TASK_LIMIT) next.add(id)
      return next
    }))
  }

  const ready = !!destination && !!name.trim() && name.trim().length <= 100 &&
    (!includeBrief || brief.trim().length <= 500) && !pending

  async function copy() {
    if (!connection || !ready) return
    setPending(true)
    setError('')
    try {
      const result = await copyProjectToTeam(connection, workspace, {
        operationId, project: { name: name.trim(), description: includeBrief ? brief.trim() : '', targetDate: project.targetDate },
        tasks: projectCopyTasks(state, project.id, selected, includeDetails),
      })
      setCopied(result)
    } catch (error) {
      setError(errorText(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal open label="Copy to Team" onClose={() => { if (!pending) onClose() }}>
      <div className="space-y-4 p-5">
        <h2 className="text-base font-semibold">Copy to Team</h2>
        {copied ? (
          <>
            <p role="status" className="text-sm text-fg-muted">
              Copied {name} and {copied.taskCount} selected {copied.taskCount === 1 ? 'task' : 'tasks'} to {destination?.name}.
            </p>
            <Button size="sm" onClick={onClose}>Done</Button>
          </>
        ) : !connection || loadError || destinations?.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-fg-muted">
              {loadError || 'Sign in as an Admin or Member of a Team workspace to copy this project.'}
            </p>
            <Link to="/team" className="text-sm text-accent hover:underline">Open Team</Link>
          </div>
        ) : !destinations ? <p role="status" className="text-sm text-fg-muted">Loading Team workspaces…</p> : (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void copy() }}>
            <fieldset className="space-y-3" disabled={pending}>
              <Field label="Destination">
                <Select aria-label="Team destination" value={workspace}
                  onChange={(event) => changePreview(() => setWorkspace(event.target.value))}>
                  <option value="">Choose a Team workspace</option>
                  {destinations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </Select>
              </Field>
              <Field label="Copy name">
                <Input aria-label="Copy name" required maxLength={100} value={name}
                  onChange={(event) => changePreview(() => setName(event.target.value))} />
              </Field>
              <p className="text-xs text-fg-muted">{project.targetDate ? `Target date ${project.targetDate}` : 'No target date'}</p>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={includeBrief} onChange={(event) => changePreview(() => setIncludeBrief(event.target.checked))} />
                Include the project brief
              </label>
              {includeBrief && <Field label="Brief to share">
                <textarea aria-label="Brief to share" rows={3} value={brief} maxLength={500}
                  className="w-full rounded-control border border-line bg-surface-2 p-2 text-xs"
                  onChange={(event) => changePreview(() => setBrief(event.target.value))} />
              </Field>}
              {tasks.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium">{selected.size} tasks selected</p>
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-control border border-line p-2">
                    {tasks.map((task) => <label key={task.id} className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={selected.has(task.id)} onChange={() => toggleTask(task.id)}
                        disabled={!selected.has(task.id) && selected.size >= COPY_TASK_LIMIT} />
                      <span className="text-fg-subtle">{task.key}</span>
                      <span>{task.title}</span>
                    </label>)}
                  </div>
                  <p className="text-xs text-fg-muted">Selected tasks include their title, workflow role, priority, and due date. Team assigns new keys.</p>
                  {selected.size > 0 && <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={includeDetails}
                      onChange={(event) => changePreview(() => setIncludeDetails(event.target.checked))} />
                    Include descriptions and checklists for selected tasks
                  </label>}
                </div>
              )}
            </fieldset>
            <p className="text-xs text-fg-muted">This creates a separate project that members of the destination workspace can access.</p>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" disabled={pending} onClick={onClose}>Cancel</Button>
              <Button type="submit" size="sm" variant="primary" disabled={!ready}>{pending ? 'Copying…' : 'Copy project'}</Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  )
}
