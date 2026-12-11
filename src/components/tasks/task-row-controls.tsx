/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Task Row Controls
 */

//=====> Imports <=====//

import type { HTMLAttributes, InputHTMLAttributes } from 'react'

import { StatusIcon } from '@/components/issues/issue-bits'
import type { Status } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ActionButton, TextControl } from '@/components/sdk-controls'

//=====> Task Row Controls <=====//

export function TaskRow({ className, style, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      style={{ paddingInlineStart: 12, ...style }}
      className={cn(
        'group relative flex w-full items-center gap-2.5 py-[7px] pe-3 transition-colors outline-none',
        'hover:bg-surface-2 focus-visible:bg-surface-2',
        className,
      )}
    />
  )
}

export function TaskCompletion({ status, onToggle }: { status: Status; onToggle?: () => void }) {
  const label = status === 'done' ? 'Mark as not done' : 'Mark as done'
  const icon = <StatusIcon status={status} className="size-[15px]" />
  return onToggle ? (
    <ActionButton type="button" aria-label={label} title={label} className="grid size-5 shrink-0 place-items-center rounded transition-colors hover:bg-surface-3"
      onClick={(event) => { event.stopPropagation(); onToggle() }}>
      {icon}
    </ActionButton>
  ) : <span className="grid size-5 shrink-0 place-items-center">{icon}</span>
}

export function TaskBlockedBadge({ keys }: { keys: readonly string[] }) {
  if (!keys.length) return null
  return <span className="w-fit shrink-0 rounded border border-danger/30 bg-danger/5 px-1.5 py-px text-[10px] text-danger"
    title={`Blocked by ${keys.join(', ')}`}>Blocked</span>
}

export function TaskTitle({ title, done, onOpen }: { title: string; done: boolean; onOpen?: () => void }) {
  const className = cn('min-w-0 flex-1 truncate text-start text-[13px] outline-none',
    done ? 'text-fg-subtle line-through decoration-fg-subtle/40' : 'text-fg')
  return onOpen ? (
    <ActionButton type="button" className={className} onClick={(event) => { event.stopPropagation(); onOpen() }}>{title}</ActionButton>
  ) : <span className={className}>{title}</span>
}


export function TaskTitleInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <TextControl className={cn('w-full bg-transparent pr-10 text-[16px] font-medium tracking-[-0.01em] text-fg outline-none placeholder:text-fg-subtle', className)} {...props} />
  )
}
