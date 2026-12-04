/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Windows Title Bar
 */

import { useEffect, useState } from 'react'
import type { Window } from '@tauri-apps/api/window'
import { Copy, Minus, Square, X } from 'lucide-react'

import { IconButton } from './ui'

export function WindowTitleBar({ appWindow }: { appWindow: Window }) {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let active = true
    function syncMaximized() {
      void appWindow.isMaximized().then((value) => {
        if (active) setMaximized(value)
      }).catch(console.error)
    }

    const resized = appWindow.onResized(syncMaximized)
    void resized.then(syncMaximized).catch(console.error)
    return () => {
      active = false
      void resized.then((unlisten) => unlisten()).catch(console.error)
    }
  }, [appWindow])

  const MaximizeIcon = maximized ? Copy : Square
  const control = 'h-8 w-11 rounded-none text-fg-muted focus-visible:ring-inset'

  return (
    <div dir="ltr" data-axiom-title-bar="" data-tauri-drag-region="deep" className="relative z-[100] flex h-8 shrink-0 select-none items-center justify-between border-b border-line bg-surface">
      <div className="flex items-center gap-2 ps-3 text-[11px] font-medium text-fg-muted">
        <img src="/brand/axiom-mark.png" alt="" draggable={false} className="size-4 rounded-[4px]" />
        <span>Axiom Core</span>
      </div>
      <div data-tauri-drag-region="false" className="flex">
        <IconButton label="Minimize window" className={control} onClick={() => void appWindow.minimize().catch(console.error)}>
          <Minus className="size-3.5" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={maximized ? 'Restore window' : 'Maximize window'}
          className={control}
          onClick={() => void appWindow.toggleMaximize().catch(console.error)}
        >
          <MaximizeIcon className="size-3" aria-hidden="true" />
        </IconButton>
        <IconButton
          label="Close window"
          className={`${control} hover:bg-[#c42b1c] hover:text-white`}
          onClick={() => void appWindow.close().catch(console.error)}
        >
          <X className="size-3.5" aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  )
}
