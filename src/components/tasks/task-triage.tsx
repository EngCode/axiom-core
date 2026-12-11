/**======> Reference By Comment <======
 * ===> 01 - Triage Records and Layout
 * ===> 02 - Selection and Inspection
 */

import { useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { StatusIcon } from '@/components/issues/issue-bits'
import { TaskBlockedBadge } from '@/components/tasks/task-row-controls'
import { RichContent, plainText } from '@/lib/rich-text'
import type { Status } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ActionButton } from '@/components/sdk-controls'

//=====> Triage Records and Layout <=====//

export type TriageTask = {
  id: string
  key: string
  title: string
  status: Status
  statusLabel: string
  updatedAt: string
  description: string
  assignee?: string
  blockerKeys?: string[]
}

type Depth = 'list' | 'preview' | 'inspect'
export type TriageRowProps = HTMLAttributes<HTMLElement> & { 'data-triage-row': string }
const updatedFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function TriageStatus({ task }: { task: TriageTask }) {
  return <span className="inline-flex min-w-0 items-center gap-1.5">
    <StatusIcon status={task.status} />
    <span className="truncate">{task.statusLabel}</span>
  </span>
}

function TriageInspector({ task, expanded, activity }: {
  task: TriageTask
  expanded: boolean
  activity: (id: string) => ReactNode
}) {
  return (
    <>
      <div className="space-y-1">
        <p className="text-xs text-fg-subtle">{task.key}</p>
        <h2 className="break-words text-base font-semibold text-fg">{task.title}</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs text-fg-muted">
          <TriageStatus task={task} />
          {task.blockerKeys && <TaskBlockedBadge keys={task.blockerKeys} />}
          {task.assignee && <span>{task.assignee}</span>}
        </div>
      </div>
      {expanded ? (
        <>
          <section className="space-y-2 border-t border-line pt-3">
            <h3 className="text-xs font-semibold text-fg">Description</h3>
            {task.description ? <RichContent className="break-words text-sm" content={task.description} /> :
              <p className="text-xs text-fg-subtle">No description</p>}
          </section>
          <section className="space-y-2 border-t border-line pt-3">
            <h3 className="text-xs font-semibold text-fg">Activity</h3>
            {activity(task.id)}
          </section>
        </>
      ) : task.description && (
        <p className="line-clamp-3 break-words text-xs leading-5 text-fg-muted">{plainText(task.description)}</p>
      )}
    </>
  )
}

//=====> Selection and Inspection <=====//

export function TaskTriage({ tasks, showAssignee = false, emptyMessage = 'No tasks match this view.', renderActivity, onOpen, renderList }: {
  tasks: TriageTask[]
  showAssignee?: boolean
  emptyMessage?: string
  renderActivity: (id: string) => ReactNode
  onOpen: (id: string) => void
  renderList?: (rowProps: (id: string) => TriageRowProps) => ReactNode
}) {
  const [selectedId, setSelectedId] = useState<string>()
  const [depth, setDepth] = useState<Depth>('list')
  const list = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const panelId = useId()
  const selected = tasks.find(({ id }) => id === selectedId) ?? (renderList ? undefined : tasks[0])
  const activeDepth = selected ? depth : 'list'

  function visibleRows() {
    return Array.from(list.current?.querySelectorAll<HTMLElement>('[data-triage-row]') ?? [])
  }

  function focusRow(target: HTMLElement | undefined) {
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  }

  useLayoutEffect(() => {
    if (activeDepth !== 'inspect' || !panel.current) return
    panel.current.focus({ preventScroll: true })
    const bounds = panel.current.getBoundingClientRect()
    if (bounds.top >= window.innerHeight || bounds.bottom <= 0) panel.current.scrollIntoView({ block: 'nearest' })
  }, [activeDepth])

  function changeDepth(next: Depth) {
    setDepth(next)
    if (next !== 'inspect') {
      const rows = visibleRows()
      focusRow(rows.find((row) => row.dataset.triageRow === selected?.id) ?? rows[0])
    }
  }

  function handleRowKey(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget) return
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowDown': {
        const rows = visibleRows()
        const index = rows.indexOf(event.currentTarget)
        focusRow(rows[index + (event.key === 'ArrowUp' ? -1 : 1)])
        break
      }
      case ' ':
        changeDepth(activeDepth === 'preview' ? 'list' : 'preview')
        break
      case 'Enter':
        changeDepth('inspect')
        break
      case 'Escape':
        if (activeDepth === 'list') return
        changeDepth(activeDepth === 'inspect' ? 'preview' : 'list')
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  function rowProps(id: string): TriageRowProps {
    const current = selected?.id === id
    return {
      'data-triage-row': id,
      tabIndex: renderList || current ? 0 : -1,
      'aria-pressed': renderList ? undefined : current,
      'aria-current': renderList && current ? true : undefined,
      'aria-controls': panelId,
      'aria-expanded': !renderList && current ? activeDepth !== 'list' : undefined,
      onFocus: (event) => { if (event.target === event.currentTarget) setSelectedId(id) },
      onClick: (event) => {
        event.currentTarget.focus({ preventScroll: true })
        setSelectedId(id)
        setDepth(renderList && activeDepth === 'inspect' ? 'inspect' : 'preview')
      },
      onDoubleClick: (event) => {
        event.preventDefault()
        onOpen(id)
      },
      onKeyDown: handleRowKey,
    }
  }

  // Keep the first two columns usable beside the expanded inspector.
  const columns = cn('grid grid-cols-[minmax(3rem,auto)_minmax(0,1fr)] items-center gap-2',
    activeDepth !== 'inspect' && (showAssignee
      ? 'md:grid-cols-[4.5rem_minmax(0,1fr)_6rem_7rem_8rem]'
      : 'md:grid-cols-[4.5rem_minmax(0,1fr)_7rem_8rem]'))
  const metadata = cn('hidden', activeDepth !== 'inspect' && 'md:block')

  return (
    <div className={cn(!renderList && 'material-panel rounded-card border')}>
      {renderList && <p className="px-4 py-2 text-xs text-fg-muted">Select an issue to view its details.</p>}
      <div className={cn('grid lg:motion-safe:transition-[grid-template-columns] lg:motion-safe:duration-200 motion-reduce:transition-none',
        activeDepth === 'inspect' ? 'lg:grid-cols-[minmax(0,1fr)_52%]' :
          activeDepth === 'preview' ? 'lg:grid-cols-[minmax(0,1fr)_30%]' : 'lg:grid-cols-[minmax(0,1fr)_0%]')}>
        <div ref={list} role="group" aria-label="Triage tasks" className="min-w-0">
          {renderList ? renderList(rowProps) : <>
          <div aria-hidden="true" className={cn(columns, 'border-b border-line bg-surface-2/50 px-4 py-2 text-xs font-medium text-fg-subtle')}>
            <span>Key</span><span>Title</span><span className={metadata}>Status</span>
            {showAssignee && <span className={metadata}>Assignee</span>}
            <span className={metadata}>Updated</span>
          </div>
          <div className="divide-y divide-line/70">
            {tasks.map((task) => {
              const current = selected?.id === task.id
              const date = new Date(task.updatedAt)
              return (
                <ActionButton key={task.id} type="button" {...rowProps(task.id)}
                  className={cn(columns, 'w-full px-4 py-2 text-start text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                    current ? 'bg-accent-soft text-fg' : 'hover:bg-surface-2')}>
                  <span className="truncate font-mono text-fg-subtle">{task.key}</span>
                  <span className="flex min-w-0 items-center gap-2 font-medium text-fg">
                    <span className="truncate">{task.title}</span>
                    {task.blockerKeys && <TaskBlockedBadge keys={task.blockerKeys} />}
                  </span>
                  <span className={metadata}><TriageStatus task={task} /></span>
                  {showAssignee && <span className={cn(metadata, 'truncate text-fg-muted')}>{task.assignee ?? 'Unassigned'}</span>}
                  <time className={cn(metadata, 'text-fg-muted tabular-nums')} dateTime={task.updatedAt}>
                    {Number.isNaN(date.getTime()) ? '—' : updatedFormat.format(date)}
                  </time>
                </ActionButton>
              )
            })}
            {!tasks.length && <p className="px-4 py-4 text-sm text-fg-muted">{emptyMessage}</p>}
          </div></>}
        </div>

        <aside id={panelId} ref={panel} tabIndex={-1} aria-label="Task inspector" aria-hidden={activeDepth === 'list'}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            event.preventDefault()
            changeDepth(activeDepth === 'inspect' ? 'preview' : 'list')
          }}
          className={cn('min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
            !renderList && 'overflow-hidden',
            activeDepth !== 'list' && (renderList
              ? 'mt-3 material-panel rounded-card border lg:sticky lg:top-4 lg:ms-3 lg:mt-0 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto'
              : 'border-t border-line lg:border-s lg:border-t-0'))}>
          {selected && activeDepth !== 'list' && <div className="space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={() => changeDepth(activeDepth === 'inspect' ? 'preview' : 'list')}>
                {activeDepth === 'inspect' ? 'Back to preview' : 'Close preview'}
              </Button>
              {activeDepth === 'inspect' ? <Button size="sm" onClick={() => onOpen(selected.id)}>{renderList ? 'Open editor' : 'Open task'}</Button> :
                <Button size="sm" onClick={() => changeDepth('inspect')}>Inspect</Button>}
            </div>
            <TriageInspector key={selected.id} task={selected} expanded={activeDepth === 'inspect'} activity={renderActivity} />
          </div>}
        </aside>
      </div>
      {!!tasks.length && <p className="border-t border-line px-4 py-2 text-xs text-fg-subtle">
        {activeDepth === 'inspect' ? 'Esc Back to preview' : '↑ ↓ Select  ·  Space Preview  ·  Enter Inspect'}
      </p>}
    </div>
  )
}
