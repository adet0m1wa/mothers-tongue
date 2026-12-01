import { useEffect, useRef } from 'react'
import type { Lang } from './copy'

const ORDER: Lang[] = ['en', 'yo', 'ig', 'ha']

/**
 * The doodle square rotates slowly inside a still Nigeria outline (CSS mask), one layer per
 * language, crossfading on change. On a language change the active doodle also gets a short
 * extra turn so the switch reads as motion, not just a fade.
 */
export function MapStage({ lang, dim }: { lang: Lang; dim: boolean }) {
  const spin = useRef<Record<string, HTMLDivElement | null>>({})

  useEffect(() => {
    const el = spin.current[lang]
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ rotate: '-40deg' }, { rotate: '0deg' }], { duration: 900, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [lang])

  return (
    <div className="map" data-dim={dim} aria-hidden="true">
      {ORDER.map((l) => (
        <div key={l} className="map-layer" data-active={l === lang}>
          <div className="map-spin" ref={(n) => { spin.current[l] = n }}>
            <img src={`/maps/doodle_${l}.webp`} alt="" draggable={false} />
          </div>
        </div>
      ))}
    </div>
  )
}
