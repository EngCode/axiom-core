/**======> Reference By Comment <======
 * ===> 01 - Tool Presets
 */

import { useState } from 'react'
import { Bookmark, X } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { type ToolPreset } from '@/lib/tools/tool-presets'
import { type ToolId } from '@/lib/tools/tools'
import { ActionButton } from '@/components/sdk-controls'

//=====> Tool Presets <=====//

export function PresetPanel({
  mode,
  presets,
  onApply,
  onSave,
  onRemove,
}: {
  mode: ToolId
  presets: ToolPreset[]
  onApply: (preset: ToolPreset) => void
  onSave: (name: string) => void
  onRemove: (preset: ToolPreset) => void
}) {
  const [name, setName] = useState('')

  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.12em] text-fg-subtle uppercase">
        <Bookmark className="size-3" />
        Presets
      </p>

      {presets.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <span
              key={preset.id}
              className="inline-flex items-center gap-1 rounded-control border border-line bg-surface-2 py-0.5 ps-2 pe-0.5 text-[10.5px]"
            >
              <ActionButton
                type="button"
                onClick={() => onApply(preset)}
                title={`Apply ${preset.name}`}
                className="text-fg-muted transition-colors hover:text-fg"
              >
                {preset.name}
              </ActionButton>
              <ActionButton
                type="button"
                aria-label={`Delete ${preset.name}`}
                title={`Delete ${preset.name}`}
                onClick={() => onRemove(preset)}
                className="grid size-5 place-items-center rounded text-fg-subtle transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <X className="size-3" />
              </ActionButton>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-1.5 text-[10.5px] leading-5 text-fg-subtle">
          Save the current {mode} settings to reuse them in one click.
        </p>
      )}

      <form
        className="mt-2 flex items-center gap-1.5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!name.trim()) return
          onSave(name.trim())
          setName('')
        }}
      >
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label="Preset name"
          maxLength={80}
          placeholder="Preset name"
          controlSize="sm"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={!name.trim()}>
          <Bookmark className="size-3.5" />
          Save
        </Button>
      </form>
    </div>
  )
}
