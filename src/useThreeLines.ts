import { useLayoutEffect, useState, type RefObject } from 'react'

const LINES = 3
const MIN_FONT = 11

/**
 * Size a caption so `text` always sets in exactly three lines.
 * Measures an invisible copy of the final text (not the scramble glyphs), then:
 *  1. if it needs more than 3 lines at the available width, steps the font size down;
 *  2. if it would fit in fewer than 3 lines, narrows the box to the widest width that
 *     still breaks into 3, so short languages don't collapse to 2 lines on wide screens.
 */
export function useThreeLines(probe: RefObject<HTMLElement | null>, host: RefObject<HTMLElement | null>, text: string, maxWidth: number) {
  const [fit, setFit] = useState<{ width?: number; fontSize?: number }>({})

  useLayoutEffect(() => {
    const p = probe.current, h = host.current
    if (!p || !h) return
    let cancelled = false
    const run = () => {
      if (cancelled) return
      const avail = Math.min(maxWidth, h.parentElement?.clientWidth ?? maxWidth)
      p.style.fontSize = ''
      const base = parseFloat(getComputedStyle(p).fontSize)
      const lines = (w: number) => {
        p.style.width = `${w}px`
        const lh = parseFloat(getComputedStyle(p).lineHeight) || base * 1.6
        return Math.round(p.getBoundingClientRect().height / lh)
      }
      let size = base
      p.style.fontSize = `${size}px`
      while (lines(avail) > LINES && size > MIN_FONT) { size -= 0.5; p.style.fontSize = `${size}px` }
      // widest box (up to the design width) that still sets in 3 lines
      let width = avail
      if (lines(avail) < LINES) {
        let lo = avail * 0.3, hi = avail // lines(lo) >= 3, lines(hi) < 3
        for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (lines(mid) >= LINES) lo = mid; else hi = mid }
        width = lo
      }
      setFit({ width: Math.floor(width), fontSize: size === base ? undefined : size })
    }
    run()
    document.fonts?.ready.then(run)
    const ro = new ResizeObserver(run)
    if (h.parentElement) ro.observe(h.parentElement)
    return () => { cancelled = true; ro.disconnect() }
  }, [probe, host, text, maxWidth])

  return fit
}
