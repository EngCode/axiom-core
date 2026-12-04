/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Theme Menu
 */

import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Check, Palette } from 'lucide-react'

import { useApp } from '@/lib/store'
import { THEMES } from '@/lib/themes/registry'
import { cn } from '@/lib/utils'

export function ThemePicker({ placement = 'down', className }: {
  placement?: 'up' | 'down'
  className?: string
}) {
  const { state, setTheme } = useApp()

  if (THEMES.length < 2) return null

  return (
    <div className={cn('relative', className)}>
      <Menu modal={false}>
        <MenuTrigger
          data-axiom-control=""
          aria-label="Change theme"
          title="Change theme"
          className="grid size-8 place-items-center rounded-control text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <Palette aria-hidden="true" className="size-4" />
        </MenuTrigger>
        <MenuContent
          side={placement === 'up' ? 'top' : 'bottom'}
          align={placement === 'up' ? 'start' : 'end'}
          sideOffset={8}
          aria-label="Theme"
          className="material-dialog z-[70] w-60 max-w-[calc(100vw-1rem)] overflow-hidden rounded-card border border-line bg-surface/95 p-1 shadow-lg"
        >
          <MenuRadioGroup
            value={state.theme}
            onValueChange={(value) => {
              const theme = THEMES.find((entry) => entry.id === value)
              if (theme) setTheme(theme.id)
            }}
          >
            {THEMES.map((theme) => (
              <MenuRadioItem
                key={theme.id}
                value={theme.id}
                label={theme.name}
                closeOnSelect
                className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-start transition-colors data-checked:bg-surface-2 data-highlighted:bg-surface-2/70"
              >
                <span aria-hidden="true" className="flex shrink-0 items-center -space-x-1">
                  {theme.swatch.map((color) => (
                    <span
                      key={color}
                      className="size-3 rounded-full border border-line"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-fg">{theme.name}</span>
                  <span className="block truncate text-[10px] text-fg-subtle">{theme.description}</span>
                </span>
                {state.theme === theme.id ? <Check aria-hidden="true" className="size-3.5 shrink-0 text-accent" /> : null}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
    </div>
  )
}
