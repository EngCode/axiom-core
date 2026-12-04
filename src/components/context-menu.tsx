/**======> Reference By Comment <======
 * ===> 01 - Imports & Types
 * ===> 02 - Context Menu
 */

//=====> Imports & Types <=====//

import { useEffect } from 'react'
import { Menu, MenuContent, MenuItem, MenuSeparator } from '@ui-sdk/react/menu'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface MenuAction {
  id: string
  label: string
  icon?: LucideIcon
  shortcut?: string
  danger?: boolean
  disabled?: boolean
  /** Draw a divider above this item. */
  divider?: boolean
  run: () => void
}

//=====> Context Menu <=====//

export function ContextMenu({ x, y, items, onClose }: {
  x: number
  y: number
  items: MenuAction[]
  onClose: () => void
}) {
  useEffect(() => {
    window.addEventListener('resize', onClose)
    return () => window.removeEventListener('resize', onClose)
  }, [onClose])

  return (
    <Menu open modal={false} onOpenChange={(next) => { if (!next) onClose() }}>
      <MenuContent
        anchor={{ x, y }}
        align="start"
        sideOffset={0}
        collisionPadding={8}
        aria-label="Actions"
        className="material-dialog menu-pop z-[70] w-56 max-w-[calc(100vw-1rem)] rounded-card border border-line bg-surface/95 p-1 shadow-2xl"
      >
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.id}>
              {item.divider ? <MenuSeparator className="my-1 h-px bg-line" /> : null}
              <MenuItem
                value={item.id}
                label={item.label}
                disabled={item.disabled}
                onSelect={item.run}
                className={cn(
                  'flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-start text-[12px] transition-colors',
                  item.danger
                    ? 'text-danger data-highlighted:bg-danger/10'
                    : 'text-fg-muted data-highlighted:bg-surface-2 data-highlighted:text-fg',
                  'data-disabled:pointer-events-none data-disabled:opacity-40',
                )}
              >
                {Icon ? <Icon aria-hidden="true" className="size-3.5 shrink-0" /> : <span className="size-3.5" />}
                <span className="flex-1 truncate">{item.label}</span>
                {item.shortcut ? (
                  <span className="font-mono text-[10px] text-fg-subtle">{item.shortcut}</span>
                ) : null}
              </MenuItem>
            </div>
          )
        })}
      </MenuContent>
    </Menu>
  )
}
