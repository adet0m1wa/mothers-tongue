import type { Lang } from './copy'

// Order matches the Rive "Viseme" enum and the prompt cards: rest, MBP, AA, E, EH, I, O, OH, U, FV, Φ, L, CONS, SH, TH.
export type Viseme = 'rest' | 'mbp' | 'aa' | 'e' | 'eh' | 'i' | 'o' | 'oh' | 'u' | 'fv' | 'phi' | 'l' | 'cons' | 'sh' | 'th'

export interface Cue { viseme: Viseme; ms: number; wordIndex: number }

const DOT_BELOW = '̣'
const VOWEL_MS = 125
const CONS_MS = 70
const GAP_MS = 70
const PAUSE_MS = 220

/**
 * Turn written copy into a viseme timeline. A stand-in until YarnGPT audio + forced alignment
 * land: the mapping follows each language's spelling rules (Yorùbá p/gb close the lips,
 * ẹ/ọ are open vowels, Hausa f is said with both lips, Igbo kp/gb/nw, English th).
 */
export function textToCues(text: string, lang: Lang): Cue[] {
  const cues: Cue[] = []
  const decomposed = text.normalize('NFD').toLowerCase()
  // collect base letters with a flag for a dot below (ẹ, ọ, ṣ, ụ, ị)
  const chars: { c: string; dot: boolean }[] = []
  for (const ch of decomposed) {
    if (/\p{M}/u.test(ch)) {
      if (ch === DOT_BELOW && chars.length) chars[chars.length - 1].dot = true
      continue
    }
    chars.push({ c: ch, dot: false })
  }
  let word = 0
  const push = (viseme: Viseme, ms: number) => {
    const last = cues[cues.length - 1]
    if (last && last.viseme === viseme && viseme !== 'rest') last.ms += ms * 0.6 // long vowels / doubled letters hold the shape
    else cues.push({ viseme, ms, wordIndex: word })
  }
  for (let i = 0; i < chars.length; i++) {
    const { c, dot } = chars[i]
    const next = chars[i + 1]?.c ?? ''
    if (/\s/.test(c)) { push('rest', GAP_MS); word++; continue }
    if (/[.,!?;:“”"’']/.test(c)) { if (/[.!?,;:]/.test(c)) push('rest', PAUSE_MS); continue }
    // digraphs
    const pair = c + next
    if (pair === 'gb' || pair === 'kp') { push('mbp', CONS_MS); i++; continue }
    if (pair === 'sh' || pair === 'ch') { push('sh', CONS_MS); i++; continue }
    if (lang === 'en' && pair === 'th') { push('th', CONS_MS); i++; continue }
    if (lang === 'ig' && (pair === 'kw' || pair === 'gw' || pair === 'nw')) { push('cons', CONS_MS * 0.6); push('u', CONS_MS); i++; continue }
    if (lang === 'ig' && pair === 'gh') { push('cons', CONS_MS); i++; continue }
    switch (c) {
      case 'a': push('aa', VOWEL_MS); break
      case 'e': push(dot && lang === 'yo' ? 'eh' : 'e', VOWEL_MS); break
      case 'i': push('i', VOWEL_MS); break
      case 'o': push(dot && lang !== 'ha' ? 'oh' : 'o', VOWEL_MS); break
      case 'u': push('u', VOWEL_MS); break
      case 'y': push(lang === 'en' && !/[aeiou]/.test(next) ? 'i' : 'cons', CONS_MS); break
      case 'w': push('u', CONS_MS); break
      case 'm': case 'b': case 'p': case 'ɓ': push('mbp', CONS_MS); break
      case 'f': push(lang === 'ha' ? 'phi' : 'fv', CONS_MS); break
      case 'v': push('fv', CONS_MS); break
      case 'l': case 'r': push('l', CONS_MS); break
      case 's': push(dot && lang === 'yo' ? 'sh' : 'cons', CONS_MS); break
      case 'j': case 'c': push('sh', CONS_MS); break
      default: push('cons', CONS_MS)
    }
  }
  push('rest', 160)
  return cues
}
