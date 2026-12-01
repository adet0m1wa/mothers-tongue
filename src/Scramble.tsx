import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Lang } from './copy'
import { Glyph, glyphsFor } from './icons'

const CYCLE_MS = 80 // how often a glyph swaps while scrambling
const HOLD_MS = 240 // time every unit spends as glyphs before the first one resolves
const GAP_PX = 3 // space between glyphs in fitted words
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  text: string
  lang: Lang
  /** heavy = solid glyphs for the display font; regular = stroked glyphs for body text */
  heavy?: boolean
  /** fitted (headline, buttons): each word is filled with as many glyphs as fit its width,
   *  GAP_PX apart; otherwise roughly one glyph per 2–3 letters (body text) */
  perLetter?: boolean
  /** start offset so blocks resolve top to bottom, like one wave through the frame */
  delay?: number
  stagger?: number
}

/**
 * Text that turns into the target language's instruments before settling on the new words.
 * Glyphs inherit font-size and colour (currentColor), so they sit in the line like letters.
 */
export function Scramble({ text, lang, heavy = false, perLetter = false, delay = 0, stagger = 22 }: Props) {
  const [shown, setShown] = useState<ReactNode>(text)
  const first = useRef(true)
  const raf = useRef(0)
  const host = useRef<HTMLSpanElement>(null)

  // layout effect: the scrambled new text must replace the old text before the next paint,
  // otherwise the old words flash at the new text's width (wrong line count, everything below jumps)
  useLayoutEffect(() => {
    if (first.current) { first.current = false; setShown(text); return }
    if (reduceMotion()) { setShown(text); return }
    const glyphs = glyphsFor(lang)
    const units = text.split(/(\s+)/)
    // fitted words: measure each incoming word in the element's own font, then use as many glyphs
    // as fit that width with GAP_PX between them (dropping one beats squeezing them together)
    let counts: number[] | null = null
    if (perLetter && host.current) {
      const cs = getComputedStyle(host.current)
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.font = cs.font
      if (cs.letterSpacing !== 'normal') (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing
      const em = parseFloat(cs.fontSize)
      const g = em * (heavy ? 0.8 : 0.74)
      counts = units.map((u) => Math.max(1, Math.floor((ctx.measureText(u).width + GAP_PX) / (g + GAP_PX))))
    }
    const offsets = units.map((_, i) => units.slice(0, i).join('').length) // letter offset of each unit
    const start = performance.now()
    const pick = (i: number, tick: number) => glyphs[(i * 7 + tick * 3) % glyphs.length]
    let lastTick = -1
    const frame = (now: number) => {
      const t = Math.max(0, now - start) // a frame timestamp can be a hair earlier than start
      const tick = Math.floor(t / CYCLE_MS)
      let wordIdx = 0
      let done = true
      const out = units.map((u, i) => {
        if (/^\s+$/.test(u)) return u
        const idx = perLetter ? offsets[i] : wordIdx++
        const resolveAt = delay + HOLD_MS + idx * stagger
        if (t >= resolveAt) return u
        done = false
        // the real letters hold the space (transparent), so the scramble sets in exactly the
        // final layout: same width, same line breaks, nothing jumps when a unit resolves
        const count = counts ? counts[i] : Math.max(1, Math.ceil(u.length / 2.4))
        return (
          <span key={i} className="scramble-unit">
            {u}
            <span className="scramble-glyphs" data-fit={counts ? '' : undefined}>
              {Array.from({ length: count }, (_, k) => <Glyph key={k} heavy={heavy} g={pick(i + k, tick)} />)}
            </span>
          </span>
        )
      })
      if (tick !== lastTick || done) { setShown(<>{out}</>); lastTick = tick }
      if (!done) raf.current = requestAnimationFrame(frame)
      else setShown(text)
    }
    frame(performance.now())
    return () => cancelAnimationFrame(raf.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={host} aria-hidden="true">{shown}</span>
    </>
  )
}
