/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Theme Menu
 */

import { useState } from 'react'
import { Menu, MenuContent, MenuItem, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Check, Palette, SlidersHorizontal } from 'lucide-react'

import { ThemeEditor } from './theme-editor'
import { Modal } from '@/components/ui'
import { useApp } from '@/lib/store'
import { THEMES } from '@/lib/themes/registry'
import { cn } from '@/lib/utils'

export function ThemePicker({ placement = 'down', className }: {
  placement?: 'up' | 'down'
  className?: string
}) {
  const { state, setTheme, customThemes } = useApp()
  const [editorOpen, setEditorOpen] = useState(false)
  const selected = customThemes.active?.id ?? state.theme
  const choices = [...THEMES, ...customThemes.themes.map(({ id, name, colors }) => ({
    id, name, description: 'Custom theme', swatch: [colors.canvas, colors.accent, colors.foreground],
  }))]

  return (
    <div className={cn('relative', className)}>
      <Menu modal={false}>
        <MenuTrigger
          data-axiom-control=""
          aria-label="Change theme"
          title="Change theme"
          className="grid size-9 place-items-center rounded-control text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <Palette aria-hidden="true" className="size-4" />
        </MenuTrigger>
        <MenuContent
          side={placement === 'up' ? 'top' : 'bottom'}
          align={placement === 'up' ? 'start' : 'end'}
          sideOffset={8}
          aria-label="Theme"
          className="material-dialog z-[70] max-h-[min(22rem,75vh)] w-60 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-card border border-line bg-surface/95 p-1 shadow-lg"
        >
          <MenuRadioGroup
            value={selected}
            onValueChange={(value) => {
              const theme = THEMES.find((entry) => entry.id === value)
              if (theme) setTheme(theme.id)
              else if (value) customThemes.select(value)
            }}
          >
            {choices.map((theme) => (
              <MenuRadioItem
                key={theme.id}
                value={theme.id}
                label={theme.name}
                closeOnSelect
                className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-start transition-colors data-checked:bg-surface-2 data-highlighted:bg-surface-2/70"
              >
                <span aria-hidden="true" className="flex shrink-0 items-center -space-x-1">
                  {[...new Set(theme.swatch)].map((color) => (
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
                {selected === theme.id ? <Check aria-hidden="true" className="size-3.5 shrink-0 text-accent" /> : null}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
          <MenuItem onSelect={() => setEditorOpen(true)}
            className="mt-1 flex min-h-9 items-center gap-2 rounded-control border-t border-line px-2 text-xs data-highlighted:bg-surface-2">
            <SlidersHorizontal aria-hidden="true" className="size-3.5" /> Customize theme
          </MenuItem>
        </MenuContent>
      </Menu>
      {editorOpen && (
        <Modal open label="Customize theme" onClose={() => setEditorOpen(false)}>
          <div className="space-y-4 p-4 sm:p-5">
            <h2 className="pe-10 text-base font-semibold">Customize theme</h2>
            <ThemeEditor />
          </div>
        </Modal>
      )}
    </div>
  )
}
