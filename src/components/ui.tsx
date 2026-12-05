/**======> Reference By Comment <======
 * ===> 01 - Imports & Style Maps
 * ===> 02 - Button & Icon Primitives
 * ===> 03 - Form Controls
 * ===> 04 - Surfaces & Feedback
 * ===> 05 - Overlays & Layout
 */

import type {
  ButtonHTMLAttributes,
  OptionHTMLAttributes,
  ReactElement,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from 'react'
import { Children, isValidElement } from 'react'
import { Avatar as SdkAvatar, AvatarFallback } from '@ui-sdk/react/avatar'
import { Dialog, DialogBackdrop, DialogContent } from '@ui-sdk/react/dialog'
import { Field as SdkField, FieldLabel } from '@ui-sdk/react/field'
import { Progress as SdkProgress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress'
import { Select as SdkSelect, SelectContent, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { ChevronDown, X } from 'lucide-react'

import { cn, initials } from '@/lib/utils'
import { ActionButton, TextControl } from './sdk-controls'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ControlSize = 'sm' | 'md'

//=====> Button & Icon Primitives <=====//

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'border-0 bg-accent-strong text-accent-fg shadow-sm',
  secondary:
    'border text-fg',
  ghost: 'border-0 bg-transparent text-fg-muted hover:bg-surface-2 hover:text-fg',
  danger:
    'border border-danger/25 bg-danger/10 text-danger hover:border-danger/40 hover:bg-danger/15',
}

const controlHeights: Record<ControlSize, string> = {
  sm: 'h-9',
  md: 'h-[42px]',
}

const buttonSizes: Record<ControlSize, string> = {
  sm: 'gap-1.5 px-2.5 text-xs',
  md: 'gap-2 px-3.5 text-[13px]',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ControlSize }) {
  return (
    <ActionButton
      type={type}
      data-action-variant={variant}
      className={cn(
        'action-control inline-flex w-auto select-none items-center justify-center rounded-control whitespace-normal font-medium outline-none',
        'focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-0',
        'disabled:pointer-events-none disabled:opacity-50',
        buttonVariants[variant],
        controlHeights[size],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  )
}

export function IconButton({
  className,
  label,
  children,
  size = 'md',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: ControlSize }) {
  return (
    <ActionButton
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'action-control grid shrink-0 place-items-center rounded-control text-fg-subtle',
        'hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none',
        controlHeights[size], size === 'sm' ? 'w-9' : 'w-[42px]',
        className,
      )}
      {...props}
    >
      {children}
    </ActionButton>
  )
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-[20px] items-center justify-center rounded border border-line',
        'bg-surface-2 px-1 text-[10px] font-medium text-fg-subtle',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

export function Progress({
  value,
  className,
  barClassName,
  color,
}: {
  value: number
  className?: string
  barClassName?: string
  color?: string
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <SdkProgress value={clamped} aria-label="Completion" data-axiom-control="">
      <ProgressTrack data-axiom-control="" className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}>
        <ProgressIndicator
          data-axiom-control=""
          className={cn('h-full rounded-full bg-accent transition-[width] duration-500', barClassName)}
          style={{ width: clamped + '%', backgroundColor: color }}
        />
      </ProgressTrack>
    </SdkProgress>
  )
}

export function Field({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <SdkField data-axiom-control="" className={cn('block space-y-1.5', className)}>
      <FieldLabel data-axiom-control="" className="text-[10.5px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
        {label}
      </FieldLabel>
      {children}
    </SdkField>
  )
}

//=====> Surfaces & Feedback <=====//

export function Card({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section {...props} className={cn('material-panel rounded-card border', className)}>{children}</section>
  )
}

export function CardHeader({
  title,
  hint,
  action,
  icon,
  className,
}: {
  title: string
  hint?: string
  action?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-4 py-2.5', className)}>
      <div className="flex min-w-0 items-center gap-2">
        {icon}
        <h2 className="truncate text-sm font-semibold tracking-[-0.01em] text-fg">{title}</h2>
        {hint ? <span className="truncate text-[11.5px] text-fg-subtle">{hint}</span> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

//=====> Form Controls <=====//

export function Input({ className, controlSize = 'md', ...props }: InputHTMLAttributes<HTMLInputElement> & { controlSize?: ControlSize }) {
  return (
    <TextControl
      className={cn(
        'control-field w-full rounded-control border border-line px-3 text-[13px] text-fg',
        'outline-none placeholder:text-fg-subtle',
        'hover:border-line-strong focus:border-accent/60 focus:ring-2 focus:ring-accent/20',
        controlHeights[controlSize], className,
      )}
      {...props}
    />
  )
}

type SelectProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value' | 'defaultValue'> & {
  controlSize?: ControlSize
  value?: string
  defaultValue?: string
  required?: boolean
  onValueChange?: (value: string) => void
}

export function Select({
  className, children, value, defaultValue, onValueChange, name, form, required, disabled, id, controlSize = 'md',
  'aria-label': label, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy,
  ...props
}: SelectProps) {
  const items = Children.toArray(children)
    .filter((child): child is ReactElement<OptionHTMLAttributes<HTMLOptionElement>> =>
      isValidElement(child) && child.type === 'option')
    .map(({ props: option }) => {
      const text = option.label ?? Children.toArray(option.children).join('')
      return { value: String(option.value ?? text), label: text, disabled: option.disabled }
    })
  const selected = value === undefined ? undefined : items.some((item) => item.value === value)
    ? value : items[0]?.value ?? null

  return (
    <SdkSelect
      value={selected}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={(next) => onValueChange?.(next ?? '')}
      items={items}
      name={name}
      form={form}
      required={required}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={cn(
          'action-control control-face flex w-full min-w-0 items-center justify-between gap-2 rounded-control border border-line py-0 ps-3 pe-2.5',
          'text-[13px] text-fg outline-none',
          'hover:border-line-strong focus:border-accent/60 focus:ring-2 focus:ring-accent/20',
          controlHeights[controlSize], className,
        )}
        type="button"
        {...props}
      >
        <SelectValue className="min-w-0 truncate" />
        <ChevronDown aria-hidden="true" className="control-select-chevron size-3.5 shrink-0 text-fg-subtle" />
      </SelectTrigger>
      <SelectContent className="material-dialog z-[75] rounded-control border border-line bg-surface/95 p-1 text-fg shadow-lg" />
    </SdkSelect>
  )
}

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizes = {
    sm: 'size-6 text-[10px]',
    md: 'size-8 text-[11px]',
    lg: 'size-10 text-[13px]',
  }
  return (
    <SdkAvatar
      data-axiom-control=""
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold text-accent-fg',
        'bg-gradient-to-br from-accent to-accent/60 ring-1 ring-inset ring-white/20',
        sizes[size],
        className,
      )}
      title={name}
    >
      <AvatarFallback data-axiom-control="">{initials(name)}</AvatarFallback>
    </SdkAvatar>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      {icon ? (
        <div className="mb-1 grid size-10 place-items-center rounded-full border border-line bg-surface-2 text-fg-subtle">
          {icon}
        </div>
      ) : null}
      <p className="text-[13px] font-medium text-fg">{title}</p>
      {description ? (
        <p className="max-w-xs text-[12.5px] leading-5 text-fg-subtle">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0 sm:flex-[1_1_18rem]">
        {eyebrow ? (
          <p className="mb-1.5 text-[10.5px] font-semibold tracking-[0.12em] text-fg-muted uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="wrap-anywhere font-display text-[clamp(1.375rem,2vw,1.75rem)] leading-tight font-semibold tracking-tight text-fg">{title}</h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl wrap-anywhere text-[13.5px] leading-6 text-fg-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

//=====> Overlays & Layout <=====//

export function Modal({
  open,
  onClose,
  children,
  className,
  label,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  label: string
}) {
  return (
    <Dialog open={open} persistentElements={['[data-axiom-title-bar]']} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogBackdrop className="top-[var(--desktop-title-bar-height,0px)] bg-black/55 backdrop-blur-[3px]" />
      <DialogContent
        aria-label={label}
        initialFocus="[data-axiom-autofocus]"
        className={cn(
          'material-dialog animate-pop-in fixed inset-auto top-[8vh] left-1/2 m-0 block h-fit max-h-[84dvh]',
          'w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 overflow-auto rounded-card border border-line p-0',
          'bg-surface/95 text-fg shadow-[0_32px_80px_-24px_rgba(0,0,0,0.55)] sm:top-[12vh] sm:max-h-[76dvh]',
          className,
        )}
      >
        <IconButton label="Close" onClick={onClose} className="absolute end-3 top-3 z-10">
          <X className="size-4" />
        </IconButton>
        {children}
      </DialogContent>
    </Dialog>
  )
}
