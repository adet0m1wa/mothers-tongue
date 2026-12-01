import { useEffect, useRef } from 'react'
import type { Lang } from './copy'

/** Background music per language. Files are pre-trimmed, loudness-matched and faded in/out at
 *  their ends (see assets-src/music), so a loop fades out and back in on its own. */
const TRACKS: Record<Lang, string> = {
  en: '/music/one-love-instrumental.mp3', // Onyeka Onwenu, "One Love" (1986), vocals removed
  yo: '/music/yo.mp3', // dùndún talking drum
  ig: '/music/ig.mp3', // ọ̀jà flute
  ha: '/music/ha.mp3', // kakaki / goje / kalangu
}
const VOLUME = 0.25 // overall music level
const DUCKED = 0.18 // level while a character is speaking
const SWITCH_S = 0.8 // crossfade between languages
const DUCK_S = 0.25
/** mute/unmute fade; the slash on the note draws over the same time (MUTE_MS in index.css) */
export const MUTE_S = 0.4

/**
 * Plays the current language's track under the page (25%, 18% under the voice). The track starts (silently if muted) on the first click or key press, since browsers block
 * sound before that, and keeps playing underneath; muting only fades the level to 0. Uses Web Audio gain (not
 * audio.volume, which iOS ignores) so the 40% level, ducking and crossfades work everywhere.
 */
export function useMusic(lang: Lang, ducked: boolean, muted: boolean) {
  const ctx = useRef<AudioContext | null>(null)
  const master = useRef<GainNode | null>(null)
  const tracks = useRef<Partial<Record<Lang, { el: HTMLAudioElement; gain: GainNode }>>>({})
  const current = useRef<Lang | null>(null)
  const langRef = useRef(lang)
  langRef.current = lang
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const lastMuted = useRef(muted)

  const track = (l: Lang) => {
    const c = ctx.current!
    let t = tracks.current[l]
    if (!t) {
      const el = new Audio(TRACKS[l]); el.loop = true; el.preload = 'auto'
      const gain = c.createGain(); gain.gain.value = 0
      c.createMediaElementSource(el).connect(gain).connect(master.current!)
      t = tracks.current[l] = { el, gain }
    }
    return t
  }

  const switchTo = (l: Lang) => {
    const c = ctx.current
    if (!c || current.current === l) return
    const now = c.currentTime
    const prev = current.current ? tracks.current[current.current] : undefined
    if (prev) {
      prev.gain.gain.cancelScheduledValues(now); prev.gain.gain.setValueAtTime(prev.gain.gain.value, now)
      prev.gain.gain.linearRampToValueAtTime(0, now + SWITCH_S)
      const el = prev.el
      setTimeout(() => { if (current.current && tracks.current[current.current]?.el !== el) { el.pause(); el.currentTime = 0 } }, SWITCH_S * 1000 + 50)
    }
    const next = track(l)
    current.current = l
    next.el.currentTime = 0
    next.el.play().catch(() => {})
    next.gain.gain.cancelScheduledValues(now); next.gain.gain.setValueAtTime(0, now)
    next.gain.gain.linearRampToValueAtTime(1, now + SWITCH_S)
  }

  // start on the first interaction
  useEffect(() => {
    // some browsers create the context suspended even inside a gesture: resume on every
    // interaction until it is running
    const start = () => {
      if (!ctx.current) {
        const c = new AudioContext()
        ctx.current = c
        master.current = c.createGain(); master.current.gain.value = mutedRef.current ? 0 : VOLUME; master.current.connect(c.destination)
        switchTo(langRef.current)
      }
      if (ctx.current.state === 'suspended') ctx.current.resume()
      if (ctx.current.state === 'running') { window.removeEventListener('pointerdown', start); window.removeEventListener('keydown', start) }
    }
    window.addEventListener('pointerdown', start); window.addEventListener('keydown', start)
    // pause with the tab, resume when it comes back
    const onVis = () => { const c = ctx.current; if (c) { if (document.hidden) c.suspend(); else c.resume() } }
    document.addEventListener('visibilitychange', onVis)
    return () => { window.removeEventListener('pointerdown', start); window.removeEventListener('keydown', start); document.removeEventListener('visibilitychange', onVis) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { switchTo(lang) }, [lang]) // eslint-disable-line react-hooks/exhaustive-deps

  // duck under the voice so the words stay clear; muted ramps to silence
  useEffect(() => {
    const c = ctx.current, m = master.current
    if (!c || !m) return
    const now = c.currentTime
    const muteChanged = lastMuted.current !== muted
    lastMuted.current = muted
    m.gain.cancelScheduledValues(now); m.gain.setValueAtTime(m.gain.value, now)
    m.gain.linearRampToValueAtTime(muted ? 0 : ducked ? DUCKED : VOLUME, now + (muteChanged ? MUTE_S : DUCK_S))
  }, [ducked, muted])
}
