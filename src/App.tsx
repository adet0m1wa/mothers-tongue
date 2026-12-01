import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COPY, LANGS, mobileHeadline, type Gender, type Lang } from './copy'
import { useThreeLines } from './useThreeLines'
import { Scramble } from './Scramble'
import { Character, type CharacterHandle } from './Character'
import { MapStage } from './MapStage'
import { useVoice, SLOW_RATE, type Take } from './useVoice'
import { useMusic } from './useMusic'
import { ArrowIcon, CloseIcon, GlyphSprite, MusicIcon, HighlightIcon, Logo, MenuIcon, SpeakerIcon } from './icons'

const useMedia = (q: string) => {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function App() {
  const [lang, setLang] = useState<Lang>('en')
  const [gender, setGender] = useState<Gender>('m')
  const [highlight, setHighlight] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const desktop = useMedia('(min-width: 1100px)')

  const c = COPY[lang]
  const hasChar = lang !== 'en'
  const charId = hasChar ? `${lang}_${gender}` : null
  const face = useRef<CharacterHandle>(null)
  const heroRef = useRef<HTMLDivElement>(null)

  const bodyRef = useRef<HTMLSpanElement>(null)
  const probeRef = useRef<HTMLSpanElement>(null)
  const bodyFit = useThreeLines(probeRef, bodyRef, c.body, desktop ? 499 : 560)

  // ---- language / gender
  // language chips never move, except H and I on mobile when going to or from English
  const chipRects = useRef<Map<string, DOMRect> | null>(null)
  const chooseLang = (l: Lang) => {
    if (l === lang) return
    if (!desktop && (l === 'en') !== (lang === 'en')) {
      chipRects.current = new Map()
      heroRef.current?.querySelectorAll<HTMLElement>('.chip[data-code]').forEach((el) => chipRects.current!.set(el.dataset.code!, el.getBoundingClientRect()))
    }
    voice.stop()
    setLang(l)
    if (l === 'en') { setHighlight(false); setSelected(null) }
  }

  useLayoutEffect(() => {
    const prev = chipRects.current
    chipRects.current = null
    if (!prev || reduceMotion()) return
    heroRef.current?.querySelectorAll<HTMLElement>('.chip[data-code]').forEach((el) => {
      const a = prev.get(el.dataset.code!)
      if (!a) return
      const b = el.getBoundingClientRect()
      const dx = a.left - b.left, dy = a.top - b.top
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' })
    })
  }, [lang])

  // gender pill: slides only when the gender changes; snaps when a language change resizes the labels
  const genderRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const lastGender = useRef(gender)
  useLayoutEffect(() => {
    const g = genderRef.current, p = pillRef.current
    if (!g || !p) return
    let last = ''
    const place = (animate: boolean) => {
      const btn = g.querySelector<HTMLElement>('button[data-on]')
      if (!btn) return
      last = `${btn.offsetLeft}/${btn.offsetWidth}`
      p.style.transition = animate && !reduceMotion() ? 'transform 280ms var(--ease-in-out), width 280ms var(--ease-in-out)' : 'none'
      p.style.width = `${btn.offsetWidth}px`
      p.style.transform = `translateX(${btn.offsetLeft}px)`
    }
    place(lastGender.current !== gender)
    lastGender.current = gender
    // labels resize when a language's text goes in (before its glyph animation): snap to the new
    // size then. Ignore reports where nothing changed, so a gender slide isn't cancelled.
    const ro = new ResizeObserver(() => {
      const btn = g.querySelector<HTMLElement>('button[data-on]')
      if (btn && `${btn.offsetLeft}/${btn.offsetWidth}` !== last) place(false)
    })
    g.querySelectorAll('button').forEach((b) => ro.observe(b))
    return () => ro.disconnect()
  }, [gender, lang, desktop])

  // ---- selection highlight box (content + 8px left/right, 10px top/bottom)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const measure = useCallback(() => {
    if (!selected || !heroRef.current) { setBox(null); return }
    const el = heroRef.current.querySelector<HTMLElement>(`[data-sel="${selected}"]`)
    if (!el) { setBox(null); return }
    const r = el.getBoundingClientRect(), h = heroRef.current.getBoundingClientRect()
    setBox({ x: r.left - h.left - 8, y: r.top - h.top - 10, w: r.width + 16, h: r.height + 20 })
  }, [selected])
  useLayoutEffect(() => { measure() }, [measure, lang, desktop])
  useEffect(() => {
    const ro = new ResizeObserver(measure)
    if (heroRef.current) ro.observe(heroRef.current)
    window.addEventListener('resize', measure)
    const t = window.setTimeout(measure, 700) // after the scramble resolves
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); clearTimeout(t) }
  }, [measure, lang])

  // ---- eyes look at the selection while highlight mode is on
  const aim = useCallback(() => {
    const f = face.current
    if (!f) return
    if (!highlight || !selected || !heroRef.current) { f.lookAt(null); return }
    const el = heroRef.current.querySelector<HTMLElement>(`[data-sel="${selected}"]`)
    const eye = f.eyePoint()
    if (!el || !eye) return
    const r = el.getBoundingClientRect()
    const dx = (r.left + r.width / 2 - eye.x) / (window.innerWidth * 0.35)
    const dy = (r.top + r.height / 2 - eye.y) / (window.innerHeight * 0.3)
    const clamp = (v: number) => Math.max(-1, Math.min(1, v))
    f.lookAt(clamp(dx), clamp(dy))
  }, [highlight, selected])
  useEffect(() => {
    aim()
    window.addEventListener('resize', aim)
    window.addEventListener('scroll', aim, { passive: true })
    const t = window.setTimeout(aim, 900) // after a character flip
    return () => { window.removeEventListener('resize', aim); window.removeEventListener('scroll', aim); clearTimeout(t) }
  }, [aim, lang, gender, desktop])

  // ---- voice. Interruptions: one voice at a time, and any change of who is talking or what is
  // being read cuts it (short fade, mouth closes). Picking another block while one is playing
  // switches to that block; tapping the playing block again (deselect) or the speaker stops it.
  const voice = useVoice(face)
  const speaking = !!voice.playing
  const [musicOff, setMusicOff] = useState(() => { try { return localStorage.getItem('music-off') !== '0' } catch { return true } /* off until the visitor turns it on */ })
  const toggleMusic = () => setMusicOff((m) => { try { localStorage.setItem('music-off', m ? '0' : '1') } catch { /* private mode */ } return !m })
  useMusic(lang, speaking, musicOff) // each language's music at 25%, 18% under the voice
  const musicBtn = (
    <button className={desktop ? 'icon-btn music-btn' : 'music-btn'} aria-pressed={!musicOff} aria-label={musicOff ? 'Turn music on' : 'Turn music off'} onClick={toggleMusic}>
      <MusicIcon off={musicOff} />
    </button>
  )
  const TAKE: Record<string, Take> = { headline: 'headline', gloss: 'gloss', body: 'caption' }
  const rateFor = (sel: string | null) => (slow && sel ? SLOW_RATE : 1)
  useEffect(() => { if (charId) voice.preload(charId) }, [charId, voice.preload])
  useEffect(() => { if (voice.playing && voice.playing.take !== 'full' && voice.playing.take !== 'intro') voice.setRate(rateFor(selected)) }, [slow]) // eslint-disable-line react-hooks/exhaustive-deps

  const select = (id: string) => {
    if (!highlight) return
    const next = selected === id ? null : id
    setSelected(next)
    face.current?.blink() // a blink as the gaze lands reads as attention
    if (voice.playing && charId) { if (next) voice.play(charId, TAKE[next], rateFor(next)); else voice.stop() }
  }
  const toggleHighlight = () => {
    if (highlight && voice.playing && voice.playing.take !== 'full' && voice.playing.take !== 'intro') voice.stop()
    setHighlight((h) => { if (h) setSelected(null); return !h })
  }

  const onSpeaker = () => {
    if (!charId) return
    if (speaking) { voice.stop(); return }
    if (highlight && selected) voice.play(charId, TAKE[selected], rateFor(selected))
    else voice.play(charId, 'full')
  }
  const onCta = () => {
    if (!hasChar || !charId) { chooseLang('yo'); return }
    voice.play(charId, 'intro')
  }
  const soon = (what: string) => {
    setToast(`${what} — coming soon`)
    setMenuOpen(false)
  }
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  // ---- pieces
  const selectable = (id: string, children: React.ReactNode, cls = '', extra?: { ref?: React.Ref<HTMLSpanElement>; style?: React.CSSProperties }) => (
    <span
      ref={extra?.ref}
      style={extra?.style}
      className={`selectable ${cls}`}
      data-sel={id}
      data-on={highlight || undefined}
      data-picked={selected === id || undefined}
      role={highlight ? 'button' : undefined}
      tabIndex={highlight ? 0 : undefined}
      onClick={() => select(id)}
      onKeyDown={(e) => { if (highlight && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(id) } }}
    >
      {children}
    </span>
  )

  // English keeps the controls and gender toggle in the layout at opacity 0, so the frame height never changes
  // English keeps the voice controls in the layout at opacity 0, so the frame height never changes.
  // Desktop (Figma "Web" frames): music, highlight, slow, speaker, and the music button stays
  // visible in English. Mobile keeps speaker, slow, highlight, with the music note in the nav.
  const hide = { 'data-hidden': !hasChar || undefined, inert: !hasChar || undefined, 'aria-hidden': !hasChar || undefined }
  const speakerBtn = (
    <button className="icon-btn" {...(desktop ? hide : {})} data-active={speaking || undefined} aria-pressed={speaking} aria-label={c.speaker} onClick={onSpeaker}>
      <SpeakerIcon />
    </button>
  )
  const speed = (
    <label className="speed" {...(desktop ? hide : {})} data-enabled={!!selected || undefined}>
      <input type="checkbox" role="switch" checked={slow} disabled={!selected} onChange={(e) => setSlow(e.target.checked)} />
      <span className="switch" aria-hidden="true"><span className="knob" /></span>
      <span className="speed-label">{c.slow}</span>
    </label>
  )
  const highlightBtn = (
    <button className="icon-btn" {...(desktop ? hide : {})} data-active={highlight || undefined} aria-pressed={highlight} aria-label={c.highlight} onClick={toggleHighlight}>
      <HighlightIcon />
    </button>
  )
  const controls = desktop ? (
    <div className="controls">{musicBtn}{highlightBtn}{speed}{speakerBtn}</div>
  ) : (
    <div className="controls" {...hide}>{speakerBtn}{speed}{highlightBtn}</div>
  )

  const genderToggle = (
    <div ref={genderRef} className="gender" role="radiogroup" aria-label="Character" data-hidden={!hasChar || undefined} inert={!hasChar || undefined} aria-hidden={!hasChar || undefined}>
      <span ref={pillRef} className="gender-pill" aria-hidden="true" />
      {(['m', 'f'] as const).map((g) => (
        <button key={g} role="radio" aria-checked={gender === g} data-on={gender === g || undefined} onClick={() => { voice.stop(); setGender(g) }}>
          <span className="gender-label"><Scramble text={g === 'm' ? c.man : c.woman} lang={lang} delay={200} perLetter /></span>
        </button>
      ))}
    </div>
  )

  const chip = (l: (typeof LANGS)[number], short: boolean) => (
    <button
      key={l.code}
      data-code={l.code}
      className={`chip ${short ? 'chip-round' : ''}`}
      data-on={lang === l.code || undefined}
      aria-pressed={lang === l.code}
      aria-label={l.name}
      onClick={() => chooseLang(l.code)}
    >
      {short ? l.initial : l.name}
    </button>
  )
  const byCode = (code: Lang) => LANGS.find((l) => l.code === code)!

  const headline = desktop ? c.headline : mobileHeadline(c.headline)
  const copy = (
    <div className="copy">
      <h1 className="headline">{selectable('headline', <Scramble text={headline} lang={lang} heavy perLetter />)}</h1>
      <p className="gloss">{selectable('gloss', <Scramble text={c.gloss} lang={lang} delay={60} />)}</p>
      <p className="body">
        {selectable('body', <Scramble text={c.body} lang={lang} delay={120} stagger={14} />, '', {
          ref: bodyRef,
          style: { width: bodyFit.width, fontSize: bodyFit.fontSize },
        })}
        <span ref={probeRef} className="body-probe" aria-hidden="true">{c.body}</span>
      </p>
    </div>
  )
  const cta = (
    <button className="cta" onClick={onCta}>
      <span><Scramble text={c.cta} lang={lang} delay={260} perLetter /></span>
      <ArrowIcon />
    </button>
  )

  return (
    <div className="page" data-lang={lang}>
      <GlyphSprite />
      <header className="nav">
        <a className="brand" href="/" aria-label="Mother’s Tongue home"><Logo /></a>
        {desktop ? (
          <>
            <nav className="links">
              {c.nav.map((n, i) => <button key={i} className="link" onClick={() => soon(COPY.en.nav[i])}><Scramble text={n} lang={lang} delay={i * 30} perLetter /></button>)}
            </nav>
            <button className="signin" onClick={() => soon('Sign in')}><Scramble text={c.signIn} lang={lang} delay={150} perLetter /></button>
          </>
        ) : (
          <>
          <span className="music-mobile">{musicBtn}</span>
          <button className="menu-btn" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
          </>
        )}
      </header>
      {!desktop && (
        <div className="sheet" data-open={menuOpen || undefined} aria-hidden={!menuOpen}>
          {c.nav.map((n, i) => <button key={i} className="sheet-link" tabIndex={menuOpen ? 0 : -1} onClick={() => soon(COPY.en.nav[i])}>{n}</button>)}
          <button className="signin" tabIndex={menuOpen ? 0 : -1} onClick={() => soon('Sign in')}>{c.signIn}</button>
        </div>
      )}

        <main className={`hero ${desktop ? 'hero-desktop' : 'hero-mobile'}`} ref={heroRef} data-has-char={hasChar || undefined} data-select={highlight || undefined}>
          {desktop ? (
            <>
              <MapStage lang={lang} dim={hasChar} />
              <Character ref={face} id={charId} className="face-desktop" label={charId ? `${byCode(lang).name} ${gender === 'm' ? 'man' : 'woman'}` : ''} />
              <div className="hero-content">
                <div className="controls-copy">
                  {controls}
                  {copy}
                </div>
                <div className="chips">{LANGS.map((l) => chip(l, false))}</div>
                <div className="actions">
                  {cta}
                  {genderToggle}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="copy-cta">{copy}{cta}</div>
              <div className="stage-mobile">
                <MapStage lang={lang} dim={hasChar} />
                {/* E and Y hold their places 60px in from the edges in every language; only H and I move */}
                <div className="char-stack">
                  <div className="char-row">
                    <Character ref={face} id={charId} className="face-mobile" label={charId ? `${byCode(lang).name} ${gender === 'm' ? 'man' : 'woman'}` : ''} />
                    {hasChar ? (
                      <>
                        <div className="chip-col">{chip(byCode('en'), true)}{chip(byCode('ha'), true)}</div>
                        <div className="chip-col">{chip(byCode('yo'), true)}{chip(byCode('ig'), true)}</div>
                      </>
                    ) : LANGS.map((l) => chip(l, true))}
                  </div>
                  {genderToggle}
                  {controls}
                </div>
              </div>
            </>
          )}
          {box && (
            <div className="sel-box" style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }} aria-hidden="true">
              <i /><i /><i /><i />
            </div>
          )}
        </main>

      <div className="toast" data-show={!!toast || undefined} role="status">{toast}</div>
    </div>
  )
}
