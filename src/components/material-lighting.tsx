import { useEffect } from 'react'

const SURFACED_PANEL = '.material-panel, .material-dialog, .calendar-surface, .dashboard-note'

export function MaterialLighting() {
  useEffect(() => {
    const preference = window.matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference) and (forced-colors: none)')
    let active: HTMLElement | null = null

    function clear() {
      if (active) delete active.dataset.lit
      active = null
    }

    function track(event: PointerEvent) {
      if (!preference.matches || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
      const panel = event.target.closest<HTMLElement>(SURFACED_PANEL)
      if (panel !== active) clear()
      if (!panel) return

      const { left, top, width, height } = panel.getBoundingClientRect()
      if (event.clientX < left || event.clientX > left + width || event.clientY < top || event.clientY > top + height) return

      active = panel
      panel.style.setProperty('--card-light-x', `${event.clientX - left}px`)
      panel.style.setProperty('--card-light-y', `${event.clientY - top}px`)
      panel.dataset.lit = ''
    }

    function leave(event: PointerEvent) {
      if (!active || event.pointerType !== 'mouse') return
      if (!(event.relatedTarget instanceof Element) || event.relatedTarget.closest(SURFACED_PANEL) !== active) clear()
    }

    document.addEventListener('pointermove', track, { passive: true })
    document.addEventListener('pointerout', leave, { passive: true })
    window.addEventListener('blur', clear)
    preference.addEventListener('change', clear)
    return () => {
      document.removeEventListener('pointermove', track)
      document.removeEventListener('pointerout', leave)
      window.removeEventListener('blur', clear)
      preference.removeEventListener('change', clear)
      clear()
    }
  }, [])

  return null
}
