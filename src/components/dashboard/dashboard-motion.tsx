/**======> Reference By Comment <======
 * ===> 01 - Lottie Metric Icons
 * ===> 02 - Greeting Companion
 */

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { AnimationItem } from 'lottie-web'
import type { LucideIcon } from 'lucide-react'

import { ActionButton } from '@/components/sdk-controls'

//=====> Lottie Metric Icons <=====//

type MetricMotion = 'tasks' | 'dates' | 'done' | 'projects'
type Point = [number, number]

const ICON_PATHS: Record<MetricMotion, Point[][]> = {
  tasks: [
    [[9, 8], [12, 8], [12, 5], [20, 5], [20, 8], [23, 8], [23, 27], [9, 27], [9, 8]],
    [[13, 14], [19, 14]], [[13, 19], [19, 19]], [[13, 23], [17, 23]],
  ],
  dates: [
    [[6, 9], [26, 9], [26, 26], [6, 26], [6, 9]],
    [[11, 6], [11, 12]], [[21, 6], [21, 12]], [[6, 15], [26, 15]], [[12, 21], [16, 21]],
  ],
  done: [
    [[16, 5], [23, 7], [27, 14], [26, 21], [21, 26], [14, 27], [7, 23], [5, 16], [7, 9], [12, 6], [16, 5]],
    [[11, 16], [15, 20], [22, 12]],
  ],
  projects: [
    [[5, 12], [16, 6], [27, 12], [16, 18], [5, 12]],
    [[5, 17], [16, 23], [27, 17]], [[5, 22], [16, 28], [27, 22]],
  ],
}

function iconAnimation(kind: MetricMotion) {
  const paths = ICON_PATHS[kind].map((vertices) => {
    // Lottie converts incoming and outgoing tangents in place.
    const path = {
      v: vertices.map(([x, y]) => [x, y]),
      i: vertices.map(() => [0, 0]),
      o: vertices.map(() => [0, 0]),
      c: false,
    }
    return { ty: 'sh', ks: { a: 0, k: path } }
  })
  const ease = { i: { x: 0.4, y: 1 }, o: { x: 0.25, y: 0 } }
  return {
    v: '5.13.0', fr: 30, ip: 0, op: 31, w: 32, h: 32, assets: [],
    layers: [{
      ind: 1, ty: 4, ip: 0, op: 31, st: 0, sr: 1, ao: 0,
      ks: {
        a: { a: 0, k: [16, 16, 0] }, p: { a: 0, k: [16, 16, 0] }, o: { a: 0, k: 100 },
        r: { a: 1, k: [{ t: 0, s: [-15], ...ease }, { t: 12, s: [9], ...ease }, { t: 25, s: [0] }] },
        s: { a: 1, k: [{ t: 0, s: [82, 82, 100], ...ease }, { t: 12, s: [106, 106, 100], ...ease }, { t: 25, s: [100, 100, 100] }] },
      },
      shapes: [...paths, { ty: 'st', c: { a: 0, k: [1, 1, 1, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 2 }, lc: 2, lj: 2 }],
    }],
  }
}

export function DashboardMotionIcon({ kind, icon: Icon }: { kind: MetricMotion; icon: LucideIcon }) {
  const holder = useRef<HTMLSpanElement>(null)
  const player = useRef<AnimationItem | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let generation = 0

    async function loadIcon() {
      const request = ++generation
      player.current?.destroy()
      player.current = null
      setReady(false)
      if (preference.matches) return
      try {
        const { default: lottie } = await import('lottie-web/build/player/lottie_light')
        if (request !== generation || !holder.current) return
        const animation = lottie.loadAnimation({
          container: holder.current, renderer: 'svg', loop: false, autoplay: true,
          animationData: iconAnimation(kind),
        })
        player.current = animation
        animation.addEventListener('DOMLoaded', () => { if (request === generation) setReady(true) })
        animation.addEventListener('data_failed', () => { if (request === generation) setReady(false) })
      } catch {
        // The static icon remains available when the player cannot load.
      }
    }

    void loadIcon()
    preference.addEventListener('change', loadIcon)
    return () => {
      generation++
      preference.removeEventListener('change', loadIcon)
      player.current?.destroy()
      player.current = null
    }
  }, [kind])

  return (
    <span aria-hidden="true" className="dashboard-widget-icon grid size-9 shrink-0 place-items-center rounded-control border border-line"
      onPointerEnter={() => { if (ready) player.current?.goToAndPlay(0, true) }}>
      {!ready && <Icon className="col-start-1 row-start-1 size-4" />}
      <span ref={holder} data-lottie={kind} className="dashboard-lottie col-start-1 row-start-1 size-6" hidden={!ready} />
    </span>
  )
}

//=====> Greeting Companion <=====//

export function GreetingCompanion() {
  const [waving, setWaving] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function look(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left - rect.width / 2) / rect.width
    const y = (event.clientY - rect.top - rect.height / 2) / rect.height
    event.currentTarget.style.setProperty('--companion-x', `${x * 12}px`)
    event.currentTarget.style.setProperty('--companion-y', `${y * 8}px`)
  }

  function wave() {
    window.clearTimeout(timer.current)
    setWaving(true)
    timer.current = window.setTimeout(() => setWaving(false), 1600)
  }

  return (
    <div className="dashboard-companion-wrap">
      <ActionButton aria-label="Wave to the dashboard companion" className="dashboard-companion rounded-card" data-waving={waving || undefined}
        onPointerMove={look}
        onPointerLeave={(event) => {
          event.currentTarget.style.removeProperty('--companion-x')
          event.currentTarget.style.removeProperty('--companion-y')
        }}
        onClick={wave}>
        <span aria-hidden="true" className="dashboard-companion-body">
          <span className="dashboard-companion-antenna" />
          <span className="dashboard-companion-visor">
            <span className="dashboard-companion-eyes"><i /><i /></span>
            <span className="dashboard-companion-smile" />
          </span>
          <span className="dashboard-companion-thruster" />
        </span>
      </ActionButton>
      <span role="status" className={waving ? 'dashboard-companion-reply' : 'sr-only'}>{waving ? 'Hello!' : ''}</span>
    </div>
  )
}
