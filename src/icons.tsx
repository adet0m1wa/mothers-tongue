import type { Lang } from './copy'
import { GLYPH_PAIRS, GLYPH_SHEETS } from './glyphs'

/** Instrument / tool glyphs for the text scramble, from the icon sheets in Figma ("look here").
 * Each language has pairs: solid (next to the Ojuju headline) and outline (next to Noto text). */
type Sheet = 'yo' | 'ig' | 'ha'
export interface GlyphRef { sheet: Sheet; solid: string; outline: string }
const pairs = (sheet: Sheet): GlyphRef[] => GLYPH_PAIRS[sheet].map((p) => ({ sheet, ...p }))

export function glyphsFor(lang: Lang): GlyphRef[] {
  if (lang === 'en') return [...pairs('yo').slice(0, 3), ...pairs('ig').slice(0, 3), ...pairs('ha').slice(0, 3)]
  return pairs(lang)
}

/** The three sheets, drawn once; every glyph is a cropped <use> of its sheet. Mount once. */
export function GlyphSprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        {(Object.keys(GLYPH_SHEETS) as Sheet[]).map((k) => (
          <g key={k} id={`gs-${k}`} fill="currentColor" dangerouslySetInnerHTML={{ __html: GLYPH_SHEETS[k] }} />
        ))}
      </defs>
    </svg>
  )
}

export function Glyph({ g, heavy }: { g: GlyphRef; heavy: boolean }) {
  return (
    <svg className="glyph" viewBox={heavy ? g.solid : g.outline} aria-hidden="true">
      <use href={`#gs-${g.sheet}`} />
    </svg>
  )
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

/** Music note outline; `off` draws a slash from top left to bottom right (vanishes instantly when turned back on). Same size and stroke as the speaker icon. */
export const MusicIcon = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path {...stroke} d="M9 18V5l11-2v13" />
    <circle {...stroke} cx="6" cy="18" r="3" />
    <circle {...stroke} cx="17" cy="16" r="3" />
    <path {...stroke} className="music-slash" data-off={off || undefined} pathLength={1} d="M3 3l18 18" />
  </svg>
)

export const SpeakerIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path {...stroke} d="M11 5 6.5 9H3.5v6h3l4.5 4V5z" />
    <path {...stroke} d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
    <path {...stroke} d="M18.5 7a7 7 0 0 1 0 10" />
  </svg>
)

export const HighlightIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path {...stroke} d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8.5 10h7M8.5 14h4.5" />
  </svg>
)

export const ArrowIcon = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <path {...stroke} strokeWidth={2.2} d="M4 10h12M11 5l5 5-5 5" />
  </svg>
)

export const MenuIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path {...stroke} d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)

export const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path {...stroke} d="M6 6l12 12M18 6 6 18" />
  </svg>
)

/** Tongue mark from the Figma nav. */
export const Logo = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={(size * 35) / 40} viewBox="0 0 40 35" aria-hidden="true">
    <path
      fill="currentColor"
      d="M27.43 10.9c.46-.01.82.06 1.19.33.38.27.62.68.67 1.14.06.56-.17 1.09-.61 1.46-.97.82-3.79 1.39-5.1 1.6-.51.08-2.07.18-2.36.55-.4.51.05 9.25-.24 10.85-.06.33-.15.63-.38.89-.27.29-.61.46-1.01.48-.43.02-.87-.07-1.18-.37-.29-.27-.41-.65-.49-1.02-.16-.81-.1-1.69-.1-2.52l.01-3.27c0-1.26.01-2.52-.05-3.78-.01-.32.04-1.36-.38-1.44-2.15-.41-4.79-.6-6.73-1.69a1.84 1.84 0 0 1-.79-1.05c-.11-.45-.02-.93.24-1.32.69-1.01 1.77-.8 2.74-.47 3.61 1.17 7.47 1.35 11.17.52 1.12-.24 2.4-.7 3.4-.88Z"
    />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="2.81"
      strokeLinecap="round"
      d="M17.45 33.41C9.9 29.92-3.96 12.7 3.59 4.44c6.91-7.55 14.64 1.36 15.9 2.92.09.11.26.11.35 0C21.06 5.78 28.58-3.19 35.74 4.44c7 7.47-6.09 25.42-13.67 28.97"
    />
  </svg>
)
