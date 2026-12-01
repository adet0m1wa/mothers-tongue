import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import CUES from './cues.json'
import type { CharacterHandle } from './Character'
import type { Viseme } from './visemes'

/** headline | gloss | caption are single lines; full = all three, intro = headline + gloss (built by scripts/align.ts) */
export type Take = 'headline' | 'gloss' | 'caption' | 'full' | 'intro'
export const SLOW_RATE = 0.75
const FADE_MS = 90

type CueTable = Record<string, Record<Take, { dur: number; cues: [number, Viseme][] }>>
const TABLE = CUES as unknown as CueTable

const setPitchKept = (a: HTMLAudioElement) => {
  const x = a as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean }
  x.preservesPitch = true; x.webkitPreservesPitch = true; x.mozPreservesPitch = true
}

/**
 * Plays the recorded lines and drives the mouth from the audio clock (audio.currentTime), not a
 * timer, so a slowed take (playbackRate 0.75, pitch kept) and any stutter stay in sync.
 * One voice at a time: starting a take, or calling stop(), cuts whatever is playing with a short
 * fade and closes the mouth.
 */
export function useVoice(face: RefObject<CharacterHandle | null>) {
  const [playing, setPlaying] = useState<{ ch: string; take: Take } | null>(null)
  const cur = useRef<{ audio: HTMLAudioElement; raf: number } | null>(null)
  const cache = useRef<Record<string, HTMLAudioElement>>({})

  const audioFor = (ch: string, take: Take) => {
    const key = `${ch}/${take}`
    let a = cache.current[key]
    if (!a) { a = new Audio(`/audio/${key}.mp3`); a.preload = 'auto'; setPitchKept(a); cache.current[key] = a }
    return a
  }

  /** warm a character's takes so the first press plays at once */
  const preload = useCallback((ch: string) => {
    for (const t of ['full', 'intro', 'headline', 'gloss', 'caption'] as Take[]) audioFor(ch, t).load()
  }, [])

  const stop = useCallback(() => {
    const c = cur.current
    if (!c) return
    cur.current = null
    cancelAnimationFrame(c.raf)
    face.current?.setViseme('rest')
    if (import.meta.env.DEV) (window as unknown as { __viseme: string }).__viseme = 'rest'
    setPlaying(null)
    // short fade so the cut doesn't click; the timer guarantees the cut even when frames are throttled
    const a = c.audio, v0 = a.volume, t0 = performance.now()
    let done = false
    const end = () => { if (done) return; done = true; if (cur.current?.audio === a) { a.volume = 1; return } a.pause(); a.currentTime = 0; a.volume = 1 }
    const fade = (now: number) => {
      if (done) return
      if (cur.current?.audio === a) { done = true; a.volume = 1; return } // the same take was restarted: don't fade it
      const k = Math.min(1, (now - t0) / FADE_MS)
      a.volume = v0 * (1 - k)
      if (k < 1) requestAnimationFrame(fade)
      else end()
    }
    requestAnimationFrame(fade)
    setTimeout(end, FADE_MS + 20)
  }, [face])

  const play = useCallback((ch: string, take: Take, rate = 1) => {
    stop()
    const cues = TABLE[ch]?.[take]?.cues
    if (!cues) return
    const audio = audioFor(ch, take)
    audio.pause(); audio.currentTime = 0; audio.volume = 1; audio.playbackRate = rate
    let i = -1
    const tick = () => {
      const c = cur.current
      if (!c || c.audio !== audio) return
      const ms = audio.currentTime * 1000
      let j = i
      if (j >= 0 && cues[j][0] > ms) j = -1 // seeked back
      while (j + 1 < cues.length && cues[j + 1][0] <= ms) j++
      if (j !== i) { i = j; face.current?.setViseme(j >= 0 ? cues[j][1] : 'rest'); if (import.meta.env.DEV) (window as unknown as { __viseme: string }).__viseme = j >= 0 ? cues[j][1] : 'rest' }
      if (audio.ended) { cur.current = null; face.current?.setViseme('rest'); setPlaying(null); return }
      c.raf = requestAnimationFrame(tick)
    }
    cur.current = { audio, raf: 0 }
    setPlaying({ ch, take })
    audio.play().then(() => { if (cur.current?.audio === audio) cur.current.raf = requestAnimationFrame(tick) }).catch(() => { if (cur.current?.audio === audio) stop() })
  }, [stop])

  /** change speed mid-line; the mouth follows because it reads the audio clock */
  const setRate = useCallback((rate: number) => { if (cur.current) cur.current.audio.playbackRate = rate }, [])

  // leaving the tab stops the voice instead of letting it talk to an empty room
  useEffect(() => {
    const onHide = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', onHide)
    return () => { document.removeEventListener('visibilitychange', onHide); stop() }
  }, [stop])

  return { playing, play, stop, setRate, preload }
}
