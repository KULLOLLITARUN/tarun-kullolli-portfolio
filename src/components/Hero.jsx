import { Fragment, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, stagger } from 'animejs'
import { currentJob, profile } from '../data.js'
import { hasWebGL } from '../device.js'
import { useReducedMotion, useWide } from '../hooks.js'
import { openingDue } from '../opening/state.js'
import { useCaseStudyOpen } from '../caseStudyOpen.js'
import { shortCompany } from '../text.js'
import Chat from '../chat/Chat.jsx'
import { LIGHT } from '../orb/orbTheme.js'
import KairoOrb from './KairoOrb.jsx'
import Mascot from './Mascot.jsx'
import Opening from './Opening.jsx'
import OrbGather from './OrbGather.jsx'
import OrbToClock from './OrbToClock.jsx'
import RoleDots from './RoleDots.jsx'
import SafeScene from './SafeScene.jsx'

// "AI Engineer at Quintesys, Bangalore"
const ROLE = `${currentJob.title} at ${shortCompany(currentJob.org)}, ${profile.location.split(',')[0]}`

// Three.js loads after the text has painted, so recruiters see content first.
const ParticleScene = lazy(() => import('./ParticleScene.jsx'))

// Phones and low-power devices skip the particle scene (seconds of main-thread work on a
// mid-range phone) and start straight on the solid name, Kairo and the chat.
function canRunParticles() {
  const nav = navigator
  if (window.matchMedia('(max-width: 640px)').matches) return false
  if (nav.connection?.saveData) return false
  if (nav.deviceMemory && nav.deviceMemory < 4) return false
  if (nav.hardwareConcurrency && nav.hardwareConcurrency < 4) return false
  return hasWebGL()
}

// Particles trace the real typeface, so wait (briefly) for the name's font.
function useFontsReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    const load = document.fonts?.load ? document.fonts.load("600 100px 'Archivo Wide'") : Promise.resolve()
    Promise.race([load, new Promise((r) => setTimeout(r, 1500))])
      .catch(() => {})
      .then(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [])
  return ready
}

function SplitText({ text }) {
  return (
    <span>
      {/* The letters below are split into spans for the animation, so a screen reader gets the
          whole text from here instead. */}
      <span className="sr-only split-sr">{text}</span>
      {text.split(' ').map((word, w) => (
        <Fragment key={w}>
          {w > 0 && <span aria-hidden="true"> </span>}
          <span className="word" aria-hidden="true">
            {[...word].map((ch, i) => (
              <span className="char" key={i}>
                {ch}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

// The hero's golden orb, where Kairo stands (75% across, 32% down), about 0.475 of the hero's height
// wide so its rim matches the click target in Mascot.jsx. The size moves in 20px steps so a window
// resize does not rebuild the canvas every frame. It fades out while the tour shows the clock.
function HeroOrb({ visible: revealed, reduce, heroRef, onFail }) {
  const [size, setSize] = useState(300)
  const [touring, setTouring] = useState(false)
  const visible = revealed && !touring
  // For the first few seconds after the reveal the orb has no fade (its pieces build it).
  const [intro, setIntro] = useState(true)
  useEffect(() => {
    if (!revealed) return
    const t = setTimeout(() => setIntro(false), 4000)
    return () => clearTimeout(t)
  }, [revealed])
  useEffect(() => {
    const on = () => setTouring(true)
    const off = () => setTouring(false)
    window.addEventListener('kairo-tour', on)
    window.addEventListener('kairo-tour-end', off)
    return () => {
      window.removeEventListener('kairo-tour', on)
      window.removeEventListener('kairo-tour-end', off)
    }
  }, [])
  useEffect(() => {
    const el = heroRef.current
    if (!el) return
    const measure = () => setSize(Math.max(200, Math.round((el.clientHeight * 0.475) / 20) * 20))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [heroRef])
  const tail = Math.round(size * 0.75)
  // The orb lights the hero behind it and the top of the chat panel, in its inner colour. The
  // strength goes straight to the two elements' opacity each frame (cheap); the tint is rewritten
  // only when the colour has moved.
  const lightEl = useRef(null)
  const tint = useRef('')
  const onLight = useCallback(
    (strength, inner) => {
      const glow = lightEl.current
      if (!glow) return
      glow.style.opacity = visible ? strength : 0
      const chat = heroRef.current?.querySelector('.chat-light')
      if (chat) chat.style.opacity = visible ? strength * LIGHT.chat : 0
      const step = LIGHT.colourStep
      const key = inner.map((x) => Math.round(x / step)).join(',')
      if (key === tint.current) return
      tint.current = key
      const rgb = inner.map((x) => Math.round(x)).join(',')
      glow.style.background = `radial-gradient(closest-side, rgba(${rgb},0.3), rgba(${rgb},0.1) 45%, rgba(${rgb},0) 100%)`
      if (chat) chat.style.background = `linear-gradient(to bottom, rgba(${rgb},0.3), rgba(${rgb},0) 45%)`
    },
    [visible, heroRef],
  )
  return (
    <>
      <div ref={lightEl} className="kairo-orb-light" aria-hidden="true" />
      {/* The canvas has extra room below the orb for its pieces to drift into as the page scrolls; the
          wrapper is nudged down by half of it so the orb itself stays where it was. */}
      <div
        className={`kairo-orb-hero${visible ? ' is-visible' : ''}${intro ? ' is-intro' : ''}`}
        style={{ marginTop: tail / 2 }}
        aria-hidden="true"
      >
        {/* Not drawn until the reveal: during the particle intro the orb is not on screen yet. */}
        <KairoOrb size={size} tail={tail} scrollApart={!reduce} onFail={onFail} onLight={onLight} paused={!revealed} />
      </div>
    </>
  )
}

// The page's main heading, unless a case study is open (caseStudyOpen.js).
function MainTitle() {
  const Tag = useCaseStudyOpen() ? 'p' : 'h1'
  return (
    <Tag id="hero-title" className="sr-only">
      {profile.name}, {ROLE}
    </Tag>
  )
}

export default function Hero({ onTour }) {
  const ref = useRef(null)
  const nameRef = useRef(null)
  const roleRef = useRef(null)
  const [particles, setParticles] = useState(canRunParticles)
  const reduce = useReducedMotion()
  const wide = useWide()
  const fontsReady = useFontsReady()
  // On a computer Kairo is the golden orb (a still one with reduced motion); on phones and tablets it is
  // the alarm clock, which also steps in if the orb's canvas cannot draw.
  const [orbFailed, setOrbFailed] = useState(false)
  const onOrbFail = useCallback(() => setOrbFailed(true), [])
  const orbOn = wide && !orbFailed
  // Phase 1: the name forms. Phase 2 ("split"): name moves aside, face + chat appear.
  const [split, setSplit] = useState(() => reduce || !particles)
  // Phase 3 ("resolved"): the particles hand over to the crisp, solid name.
  const [resolved, setResolved] = useState(() => reduce || !particles)
  // Before phase 1, on a visitor's first load, the opening (src/opening) covers the page. It is
  // 'starting', 'playing', then 'leaving' while the name forms, or 'cut' when it is skipped.
  const [film, setFilm] = useState(() => (particles && !reduce && openingDue() ? 'starting' : null))
  const [skippable] = useState(!!film)
  const covered = film === 'starting' || film === 'playing'
  const onFilmStart = useCallback(() => setFilm((f) => (f === 'starting' ? 'playing' : f)), [])
  const onFilmFly = useCallback(() => setFilm('leaving'), [])
  const onFilmEnd = useCallback(() => setFilm(null), [])

  // The pause between the golden sweep and moving the name aside; cleared if the hero goes away first.
  const splitTimer = useRef()
  useEffect(() => () => clearTimeout(splitTimer.current), [])
  // Everything in place at once.
  const endIntro = useCallback(() => {
    clearTimeout(splitTimer.current)
    setFilm((f) => f && 'cut')
    setSplit(true)
    setResolved(true)
  }, [])
  // The browser took the graphics away: carry on without particles.
  const onLost = useCallback(() => {
    setParticles(false)
    endIntro()
  }, [endIntro])

  // The navigation stays out of sight while the page is covered.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('is-opening', covered)
    return () => document.documentElement.classList.remove('is-opening')
  }, [covered])

  // On that first load any key, click, tap or turn of the wheel skips to the page, and so does turning
  // a tablet, which swaps the orb and the clock.
  useEffect(() => {
    if (!skippable || split) return
    const turned = window.matchMedia('(max-width: 899px)')
    const events = ['pointerdown', 'keydown', 'wheel']
    for (const e of events) window.addEventListener(e, endIntro, { passive: true })
    turned.addEventListener('change', endIntro)
    return () => {
      for (const e of events) window.removeEventListener(e, endIntro)
      turned.removeEventListener('change', endIntro)
    }
  }, [skippable, split, endIntro])

  // Normally the particle scene resolves the name after its white sweep (onSwept);
  // this is only a safety net in case frames stall.
  useEffect(() => {
    if (!split || resolved) return
    const t = setTimeout(() => setResolved(true), 6000)
    return () => clearTimeout(t)
  }, [split, resolved])

  // Scrolling ends the intro early, so its particles are free to build the cards.
  useEffect(() => {
    if (resolved) return
    const onScroll = () => {
      if (window.scrollY >= 8) endIntro()
    }
    onScroll() // the page may open partway down
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [resolved, endIntro])

  // Safety net: never leave visitors waiting if WebGL is slow to start (the opening has its own).
  useEffect(() => {
    if (covered) return
    const t = setTimeout(() => setSplit(true), 7000)
    return () => clearTimeout(t)
  }, [covered])

  useEffect(() => {
    if (!split || reduce) return
    const q = (s) => ref.current.querySelectorAll(s)
    const anims = [
      animate(q('.hero-role .char'), {
        opacity: [0, 1],
        translateY: ['0.5em', 0],
        delay: stagger(35, { start: 900 }),
        duration: 700,
        ease: 'outExpo',
      }),
      animate(q('.hero-quote .char'), {
        opacity: [0, 1],
        delay: stagger(10, { start: 1300 }),
        duration: 300,
        ease: 'linear',
      }),
      animate(q('.reveal'), {
        opacity: [0, 1],
        translateY: [12, 0],
        delay: stagger(140, { start: 1700 }),
        duration: 900,
        ease: 'outExpo',
      }),
    ]
    return () => anims.forEach((a) => a.revert())
  }, [split, reduce])

  return (
    <section
      id="top"
      ref={ref}
      className={`hero${reduce ? '' : ' intro'}${split ? ' is-split' : ''}`}
      aria-labelledby="hero-title"
    >
      <div className="hero-canvas" aria-hidden="true">
        {film ? (
          <Opening
            ready={fontsReady}
            cut={film === 'cut'}
            onStart={onFilmStart}
            onFly={onFilmFly}
            onEnd={onFilmEnd}
            onFail={endIntro}
          />
        ) : null}
        {/* Loading the scene is heavy, so "Welcome" gets going first. */}
        {particles && fontsReady && film !== 'starting' ? (
          <SafeScene onFail={onLost}>
            <Suspense fallback={null}>
              <ParticleScene
                split={split}
                resolved={resolved}
                nameAnchor={nameRef}
                reduce={reduce}
                wide={wide}
                // Move aside as soon as the golden sweep (2.4s) has crossed the name.
                onFormed={() => {
                  splitTimer.current = setTimeout(() => setSplit(true), 2400)
                }}
                onSwept={() => setResolved(true)}
                onLost={onLost}
              />
            </Suspense>
          </SafeScene>
        ) : null}
      </div>

      <MainTitle />

      <div className="hero-left">
        {/* Crisp name; the particle name lands exactly on this element, then dissolves.
            On hover, a spotlight around the cursor opens it back up into particles. */}
        <div className="hero-glow">
          <p ref={nameRef} className={`hero-name${resolved ? ' is-resolved' : ''}`} aria-hidden="true">
            {profile.name
              .toUpperCase()
              .split(' ')
              .map((w) => (
                <span key={w}>{w}</span>
              ))}
          </p>
        </div>
        <p className="hero-role">
          <span ref={roleRef} className="role-text">
            <SplitText text={ROLE} />
          </span>
          {particles && resolved && !reduce ? <RoleDots textRef={roleRef} /> : null}
        </p>
        <p className="hero-quote">
          <SplitText text={profile.tagline} />
        </p>
        <div className="hero-links reveal">
          <a href="#experiments" className="btn btn-primary btn-big" data-kairo="work" data-cursor="work">
            See my work
          </a>
          <button type="button" className="tour-link" data-kairo="tour" data-cursor="tour" onClick={onTour}>
            <span className="play" aria-hidden="true">
              <svg viewBox="0 0 12 12" width="9" height="9">
                <path d="M3 1.4v9.2L10.6 6z" fill="currentColor" />
              </svg>
            </span>
            Take the 60-second tour
          </button>
        </div>
      </div>

      {orbOn ? <HeroOrb visible={split} reduce={reduce} heroRef={ref} onFail={onOrbFail} /> : null}
      {orbOn && !reduce ? <OrbGather /> : null}
      {!reduce ? <OrbToClock orb={orbOn} /> : null}
      <Mascot key={orbOn ? 'orb' : 'clock'} visible={split} orb={orbOn} />

      <div className="hero-right">
        <Chat visible={split} />
      </div>
    </section>
  )
}
