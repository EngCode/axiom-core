/**======> Reference By Comment <======
 * ===> 01 - Task Timer Card
 * ===> 02 - Project Time Panel
 */

import { useState, type FormEvent } from 'react'
import { CircleStop, Clock3, Play, Plus, Trash2, X } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, Field, Input, Select } from '@/components/ui'
import { useApp } from '@/lib/store'
import type { TimeEntry } from '@/lib/types'
import { entrySeconds, formatClock, formatDuration, useNow } from '@/lib/time'
import { cn, localISODate } from '@/lib/utils'

//=====> Task Timer Card <=====//

/** Stops the running entry after asking for an optional description. */
function StopTimerPrompt({ running, onDone }: { running: TimeEntry; onDone: () => void }) {
  const { stopTimer } = useApp()
  const [description, setDescription] = useState('')

  function save() {
    stopTimer(running.id, description.trim() || undefined)
    onDone()
  }

  return (
    <div className="space-y-1.5">
      <Input
        autoFocus
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            save()
          }
        }}
        placeholder="Add a note (optional)"
        aria-label="Timer description"
      />
      <div className="flex justify-end gap-1.5">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>Cancel</Button>
        <Button type="button" variant="primary" size="sm" onClick={save}>Save</Button>
      </div>
    </div>
  )
}

export function TaskTimerCard({ taskId, projectId }: { taskId: string; projectId: string | null }) {
  const { state, startTimer, deleteTimeEntry } = useApp()
  const [stopping, setStopping] = useState(false)
  const entries = state.timeEntries.filter((entry) => entry.taskId === taskId)
  const running = entries.find((entry) => !entry.endedAt) ?? null
  const now = useNow(!!running)
  const total = entries.reduce((sum, entry) => sum + entrySeconds(entry, now), 0)
  const clock = running ? formatClock(entrySeconds(running, now)) : formatClock(total)

  return (
    <div className="rounded-control border border-line bg-surface-2/50 p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
        <Clock3 className="size-3" />
        Time
        {running && (
          <span className="ms-auto inline-flex items-center gap-1.5 text-[10px] normal-case tracking-normal text-amber-500 dark:text-amber-400">
            <span className="size-1.5 animate-pulse rounded-full bg-amber-500 dark:bg-amber-400" />
            Running
          </span>
        )}
      </div>

      <div className="mt-2 space-y-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div
            className={cn(
              'rounded-md border border-line bg-surface-2 px-2.5 py-1.5 font-mono text-[24px] leading-none tabular-nums tracking-[0.08em]',
              running ? 'text-fg [text-shadow:0_0_14px_rgba(56,214,230,0.35)]' : 'text-fg-muted',
            )}
          >
            {clock}
          </div>
          {running ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => setStopping(true)}
              aria-label="Stop timer">
              <CircleStop className="size-3.5" />
              Stop
            </Button>
          ) : (
            <Button type="button" variant="primary" size="sm" onClick={() => startTimer({ taskId, projectId })}
              aria-label="Start timer">
              <Play className="size-3.5" />
              Start
            </Button>
          )}
        </div>

        {running && stopping && <StopTimerPrompt running={running} onDone={() => setStopping(false)} />}
      </div>

      <p className="mt-1.5 text-[10.5px] text-fg-subtle">
        Tracked {formatDuration(total)}
      </p>

      {entries.length > 0 && (
        <ul className="mt-2 space-y-1 border-t border-line/70 pt-2">
          {entries.slice(0, 4).map((entry) => (
            <li key={entry.id} className="flex items-center gap-2 text-[10.5px] text-fg-muted">
              <span className="min-w-0 flex-1 truncate">{entry.description || 'Untracked session'}</span>
              <span className="shrink-0 tabular-nums text-fg-subtle">
                {formatDuration(entrySeconds(entry, now))}
              </span>
              <button
                type="button"
                aria-label="Delete time entry"
                onClick={() => deleteTimeEntry(entry.id)}
                className="shrink-0 text-fg-subtle/60 transition-colors hover:text-danger"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

//=====> Project Time Panel <=====//

function EntryRow({ entry, now }: { entry: TimeEntry; now: number }) {
  const { state, deleteTimeEntry } = useApp()
  const task = entry.taskId ? state.issues.find((issue) => issue.id === entry.taskId) : null
  return (
    <div className="flex items-center gap-2.5 px-4 py-2 text-[11.5px]">
      <span className="min-w-0 flex-1 truncate text-fg-muted">
        {task && <span className="font-mono text-fg-subtle">{task.key} · </span>}
        {entry.description || 'Untracked session'}
      </span>
      <span className="shrink-0 tabular-nums text-fg-subtle">
        {new Date(entry.startedAt).toLocaleDateString()}
      </span>
      <span className="shrink-0 tabular-nums text-fg-muted">
        {formatDuration(entrySeconds(entry, now))}
      </span>
      <button
        type="button"
        aria-label="Delete time entry"
        onClick={() => deleteTimeEntry(entry.id)}
        className="grid size-6 shrink-0 place-items-center rounded text-fg-subtle/60 transition-colors hover:bg-danger/10 hover:text-danger"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  )
}

export function ProjectTimePanel({ projectId }: { projectId: string }) {
  const { state, addTimeEntry } = useApp()
  const entries = state.timeEntries
    .filter((entry) => entry.projectId === projectId)
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt))
  const running = entries.find((entry) => !entry.endedAt) ?? null
  const now = useNow(!!running)
  const total = entries.reduce((sum, entry) => sum + entrySeconds(entry, now), 0)
  const projectTasks = state.issues.filter((issue) => issue.projectId === projectId)

  const [description, setDescription] = useState('')
  const [taskId, setTaskId] = useState('')
  const [date, setDate] = useState(() => localISODate())
  const [hours, setHours] = useState(0)
  const [minutes, setMinutes] = useState(0)
  const [stopping, setStopping] = useState(false)
  const canAdd = description.trim().length > 0 && (hours > 0 || minutes > 0)

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canAdd) return
    const start = new Date(`${date}T00:00:00`)
    const durationSeconds = hours * 3600 + minutes * 60
    addTimeEntry({
      taskId: taskId || null,
      projectId,
      description,
      startedAt: start.toISOString(),
      endedAt: new Date(start.getTime() + durationSeconds * 1000).toISOString(),
    })
    setDescription('')
    setTaskId('')
    setHours(0)
    setMinutes(0)
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-hidden">
        <CardHeader title="Time entries" hint={formatDuration(total)} />
        {entries.length === 0 ? (
          <EmptyState
            icon={<Clock3 className="size-4" />}
            title="No time tracked"
            description="Start a timer on a task, or log time here with the form on the right."
          />
        ) : (
          <div className="divide-y divide-line/60 border-t border-line">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} now={now} />
            ))}
          </div>
        )}
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Log time" />
          <form onSubmit={submitManual} className="space-y-3 px-4 pb-4">
            <Field label="Description">
              <Input value={description} onChange={(event) => setDescription(event.target.value)}
                placeholder="What did you work on?" aria-label="Time entry description" />
            </Field>
            <Field label="Task">
              <Select aria-label="Linked task" value={taskId} onValueChange={setTaskId}>
                <option value="">No task</option>
                {projectTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.key ? `${task.key} · ` : ''}{task.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date">
              <Input type="date" aria-label="Date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Hours">
                <Input type="number" min={0} inputMode="numeric" aria-label="Hours" value={String(hours)}
                  onChange={(event) => setHours(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
              </Field>
              <Field label="Minutes">
                <Input type="number" min={0} max={59} inputMode="numeric" aria-label="Minutes" value={String(minutes)}
                  onChange={(event) => setMinutes(Math.max(0, Math.min(59, Math.floor(Number(event.target.value) || 0))))} />
              </Field>
            </div>
            {running && (stopping ? (
              <StopTimerPrompt running={running} onDone={() => setStopping(false)} />
            ) : (
              <Button type="button" variant="secondary" size="sm" className="w-full" onClick={() => setStopping(true)}>
                <CircleStop className="size-3.5" />
                Stop running timer
              </Button>
            ))}
            <Button type="submit" variant="primary" size="sm" className="w-full" disabled={!canAdd}>
              <Plus className="size-3.5" />
              Add entry
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
