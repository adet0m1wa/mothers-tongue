import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useRive, Layout, Fit, Alignment, type Rive } from '@rive-app/react-webgl2'
import type { Viseme } from './visemes'

export interface CharacterHandle {
  setViseme: (v: Viseme) => void
  /** -1..1 on each axis; null = look straight ahead */
  lookAt: (x: number | null, y?: number) => void
  blink: () => void
  /** where the eyes are on screen, for aiming the look */
  eyePoint: () => { x: number; y: number } | null
}

const ALL = ['yo_m', 'yo_f', 'ig_m', 'ig_f', 'ha_m', 'ha_f']

function RiveFace({ id, visible, onReady }: { id: string; visible: boolean; onReady: (id: string, r: Rive) => void }) {
  const { rive, RiveComponent } = useRive({
    src: `/rive/${id}.riv`,
    stateMachine: 'Character',
    autoplay: true,
    autoBind: true,
    layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
  })
  useEffect(() => { if (rive) onReady(id, rive) }, [rive, id, onReady])
  return (
    <div className="rive-layer" style={{ opacity: visible ? 1 : 0 }}>
      <RiveComponent className="rive-canvas" aria-hidden="true" />
    </div>
  )
}

/**
 * Head on a Rive canvas. All six characters are loaded and kept running under each other, so a
 * swap is only a change of which layer is visible: instant, no load, no empty frame.
 * Until the requested one has loaded, the last visible one stays on screen.
 */
export const Character = forwardRef<CharacterHandle, { id: string | null; className?: string; label: string }>(
  function Character({ id, className, label }, ref) {
    const instances = useRef<Record<string, Rive>>({})
    const [ready, setReady] = useState<Record<string, boolean>>({})
    const [shown, setShown] = useState<string | null>(null)
    const wrap = useRef<HTMLDivElement>(null)
    const look = useRef({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 })

    const onReady = useCallback((rid: string, r: Rive) => {
      instances.current[rid] = r
      setReady((s) => (s[rid] ? s : { ...s, [rid]: true }))
    }, [])
    useEffect(() => { if (!id) setShown(null); else if (ready[id]) setShown(id) }, [id, ready])
    const active = () => (shown ? instances.current[shown] : undefined)

    // spring the look so the eyes ease toward a target instead of snapping (decorative motion → spring)
    const shownRef = useRef(shown)
    shownRef.current = shown
    useEffect(() => {
      let raf = 0
      let last = performance.now()
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now
        const l = look.current
        const k = 120, c = 18
        l.vx += (k * (l.tx - l.x) - c * l.vx) * dt; l.vy += (k * (l.ty - l.y) - c * l.vy) * dt
        l.x += l.vx * dt; l.y += l.vy * dt
        const vmi = shownRef.current ? instances.current[shownRef.current]?.viewModelInstance : undefined
        if (vmi) { vmi.number('lookX')!.value = l.x; vmi.number('lookY')!.value = l.y }
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      return () => cancelAnimationFrame(raf)
    }, [])

    useImperativeHandle(ref, () => ({
      setViseme: (v) => { const e = active()?.viewModelInstance?.enum('viseme'); if (e) e.value = v },
      lookAt: (x, y = 0) => { look.current.tx = x ?? 0; look.current.ty = x === null ? 0 : y },
      blink: () => active()?.viewModelInstance?.trigger('blink')?.trigger(),
      eyePoint: () => {
        const r = wrap.current?.getBoundingClientRect()
        return r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.52 } : null
      },
    }))

    return (
      <div ref={wrap} className={`character ${className ?? ''}`} role="img" aria-label={label} data-empty={!id}>
        {ALL.map((m) => <RiveFace key={m} id={m} visible={!!id && m === shown} onReady={onReady} />)}
      </div>
    )
  },
)
