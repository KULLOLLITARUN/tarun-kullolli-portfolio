import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { faceState } from '../chat/faceState.js'
import { useReducedMotion } from '../hooks.js'
import { cueText, HELLO_KEY, HELLO_TEXT, helloWanted } from '../kairoBubble.js'
import { IDLE, moodForHour } from '../kairoMoods.js'
import { dockPose, dockSide, jumpPose, springStep, tickWobble } from '../kairoMotion.js'
import { availableThemes, isNarrow, setTheme, themeState } from '../theme.js'

// "Kairo" — an original rubber-hose alarm-clock character drawn in SVG.
// Eyes follow the cursor, it blinks, waves, talks with the chat, and its
// clock hands show the visitor's real local time. Click it and the alarm rings and a picker
// offers the time-of-day themes (theme.js), it dozes off after 30s without input,
// glances down after the particles when the page scrolls, and nods after answering.
// While an answer loads it thinks (hand on chin, thought dots, hands spinning); off-topic
// questions in a row make it confused, then annoyed, then grumpy, and a good question
// afterwards cheers it up again. A first-time visitor gets a short hello in a speech bubble,
// and it looks at the hero links and the chat box (data-kairo) with a line for each, once.

const SLEEP_MS = 30000
const RING_MS = 900
const COOL_MS = 20000 // a bad mood eases one level after this long without another miss

const C = { x: 160, y: 175 } // dial centre
// The click target over the orb, in drawing units: the orb's rim is about 19% of the hero's height
// from its centre, and the drawing is 38% of the hero's height for 400 units. Keep the CSS
// (.mascot-key.is-orb, .mascot-bubble-anchor.is-orb) in step with this.
const ORB_HIT_R = 225
const ORB_HIT_DY = 9 // the orb's centre sits a little above Kairo's dial centre
const EYES = [
  { x: 128, y: 158 },
  { x: 192, y: 158 },
]
const INK = '#0b1324'
const SKIN = '#f6d5bb'

// Arm poses: shoulder, two curve controls, hand end, and the glove (x, y, rotation).
const POSE = {
  leftHip: [66, 200, 20, 214, 26, 262, 80, 266, 84, 266, 112],
  leftChin: [70, 206, 44, 250, 80, 292, 121, 276, 126, 262, 18],
  leftUp: [64, 168, 30, 158, 20, 128, 28, 98, 28, 86, -8],
  rightWave: [256, 168, 290, 158, 300, 128, 292, 98, 292, 86, 8],
  rightHip: [254, 200, 300, 214, 294, 262, 240, 266, 236, 266, -112],
}
const lerpPose = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const armD = (p) => `M${p[0]},${p[1]} C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}`
const gloveT = (p) => `translate(${p[8]} ${p[9]}) rotate(${p[10]})`

function Glove({ pose, ref }) {
  return (
    <g ref={ref} transform={gloveT(pose)}>
      {/* a real-looking hand: four splayed fingers, a thumb, a palm that covers the finger bases, and a cuff */}
      <g transform="scale(1.1) translate(0 -2)">
        <g fill={SKIN} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
          <g transform="rotate(48 12 2)">
            <rect x="9" y="-22" width="7.5" height="26" rx="3.75" />
          </g>
          <g transform="rotate(-16 -11 -4)">
            <rect x="-15" y="-24" width="7" height="28" rx="3.5" />
          </g>
          <g transform="rotate(-6 -5 -4)">
            <rect x="-8" y="-31" width="7.5" height="35" rx="3.75" />
          </g>
          <g transform="rotate(3 2 -4)">
            <rect x="-1" y="-34" width="7.5" height="38" rx="3.75" />
          </g>
          <g transform="rotate(12 9 -4)">
            <rect x="6" y="-30" width="7.5" height="34" rx="3.75" />
          </g>
          <path d="M-16,4 Q-18,-8 -14,-8 L14,-8 Q18,-8 16,6 Q15,16 0,16 Q-15,16 -16,4 Z" />
        </g>
        <rect x="-14" y="10" width="28" height="9" rx="4" fill="#fff" stroke={INK} strokeWidth="3.4" />
      </g>
    </g>
  )
}

// A rubber-hose arm: ink outline, blue core, glove. Refs are filled in for per-frame posing.
function Arm({ pose, refs }) {
  const d = armD(pose)
  return (
    <>
      <path ref={refs.ink} d={d} fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
      <path
        ref={refs.core}
        d={d}
        fill="none"
        style={{ stroke: 'rgb(var(--tick-a-rgb))' }}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <Glove pose={pose} ref={refs.glove} />
    </>
  )
}

// Time-of-day picker, opened by clicking Kairo: above its head; if that would run under the nav,
// beside the head on the left; failing that (narrow phones), just below the top of the head. Esc, a click elsewhere or scrolling
// closes it.
const NAV_H = 80
function ThemePicker({ at, onClose }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const clampX = (x) => Math.min(Math.max(x, 12 + w / 2), innerWidth - 12 - w / 2)
    let left = clampX(at.x)
    let top = at.y - h
    if (top < NAV_H) {
      if (at.left - w - 16 >= 12) {
        left = at.left - 16 - w / 2
        top = Math.max(NAV_H, at.head - h / 2)
      } else top = at.y + 8
    }
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }, [at])
  useEffect(() => {
    box.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
    const onKey = (e) => e.key === 'Escape' && onClose()
    const onDown = (e) => !box.current?.contains(e.target) && !e.target.closest?.('.mascot-hit') && onClose()
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', onClose, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onClose)
    }
  }, [onClose])
  return (
    <div
      ref={box}
      className="theme-picker"
      role="group"
      aria-label="Time of day colours"
      style={{ left: at.x, top: at.y }}
    >
      <span className="theme-picker-label mono">Time of day</span>
      <div className="theme-picker-row">
        {availableThemes().map((t) => (
          <button
            key={t.id}
            type="button"
            className="theme-swatch"
            aria-pressed={themeState.id === t.id}
            style={{ '--a': t.swatch?.[0] ?? `rgb(${t.tickA})`, '--b': t.swatch?.[1] ?? `rgb(${t.accent})` }}
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect()
              setTheme(t.id, { x: b.left + b.width / 2, y: b.top + b.height / 2 })
              onClose()
            }}
          >
            <span className="theme-swatch-dot" aria-hidden="true" />
            <span className="theme-swatch-name">{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Mascot({ visible, hideArt = false }) {
  const reduce = useReducedMotion()
  const root = useRef(null)
  const [picker, setPicker] = useState(null) // where the theme picker is open ({ x, y }), or null
  const keyBtn = useRef(null) // the keyboard route to the picker (the circle is hidden from assistive tech)
  const hitRef = useRef(null)
  // Closing from inside the picker (Esc, choosing a colour) hands focus back to the button, so a
  // keyboard user isn't dropped at the top of the page. A scroll or click elsewhere leaves focus alone.
  const closePicker = useRef(() => {
    if (document.activeElement?.closest?.('.theme-picker')) keyBtn.current?.focus({ preventScroll: true })
    setPicker(null)
  }).current
  // Rings the alarm and opens (or closes) the time-of-day picker above Kairo's head; `el` is the circle.
  const togglePicker = (el) => {
    window.dispatchEvent(new Event('tick-ring'))
    const b = el.getBoundingClientRect()
    setPicker((p) =>
      p ? null : { x: b.left + b.width / 2, y: b.top + 4, left: b.left, head: b.top + b.height * 0.35 },
    )
  }
  const [bubble, setBubble] = useState(null) // the speech bubble's text, or null
  // Tour mode: Kairo shrinks and parks in the corner above the tour bar ({ side, h, x, y }), or null.
  const [dock, setDock] = useState(null)
  const [landing, setLanding] = useState(false) // first frame of the fly-over: no transition yet
  const bubbleOn = useRef(false) // mirrors `bubble` for the event handlers
  const hideTimer = useRef(0)
  const shownCues = useRef(new Set()).current // hero cues already spoken this visit
  const reactedCues = useRef(new Set()).current // hero cues Kairo already hopped or nodded at
  const say = useRef((text, ms) => {
    clearTimeout(hideTimer.current)
    bubbleOn.current = !!text
    setBubble(text)
    if (text) hideTimer.current = setTimeout(() => say(null), ms)
  }).current
  const r = {
    body: useRef(null),
    pupils: [useRef(null), useRef(null)],
    eyes: [useRef(null), useRef(null)],
    brows: [useRef(null), useRef(null)],
    cheeks: [useRef(null), useRef(null)],
    smile: useRef(null),
    hmm: useRef(null),
    open: useRef(null),
    arm: useRef(null),
    hammer: useRef(null),
    bells: [useRef(null), useRef(null)],
    hour: useRef(null),
    minute: useRef(null),
    legs: [useRef(null), useRef(null)],
    rings: useRef(null),
    zzz: useRef(null),
    dots: useRef(null),
    q: useRef(null),
    steam: useRef(null),
    tint: useRef(null),
    leftBack: useRef(null),
    leftFront: useRef(null),
  }
  // The left arm is drawn twice: behind the body on the hip, in front of it at the chin.
  const left = [
    { ink: useRef(null), core: useRef(null), glove: useRef(null) },
    { ink: useRef(null), core: useRef(null), glove: useRef(null) },
  ]
  const right = { ink: useRef(null), core: useRef(null), glove: useRef(null) }

  // First visit only: once Kairo has arrived and waved, a short hello (replay with ?hello).
  useEffect(() => {
    if (!visible) return
    let seen = false
    try {
      seen = localStorage.getItem(HELLO_KEY) === '1'
    } catch {
      /* private mode etc. */
    }
    if (!helloWanted(window.location.search, seen, isNarrow())) return
    const show = setTimeout(() => {
      say(HELLO_TEXT, 9000)
      try {
        localStorage.setItem(HELLO_KEY, '1')
      } catch {
        /* private mode etc. */
      }
    }, 1500)
    return () => clearTimeout(show)
  }, [visible])
  useEffect(() => () => clearTimeout(hideTimer.current), [])

  useEffect(() => {
    let raf = 0
    let pointer = null
    const look = { x: 0, y: 0 }
    let nextBlink = performance.now() + 2500
    const jitter = { x: 0, y: 0 } // small gaze jumps (saccades)
    let nextJump = performance.now() + 1500
    let lastSec = -1
    let tickAt = -1e9
    let blinkStart = -1
    let talk = 0
    let think = 0
    let waveStart = visible ? performance.now() + 900 : -1
    let nextWave = performance.now() + 14000
    let ringStart = -1
    let lastInput = performance.now()
    let sleep = 0
    let lastScrollY = window.scrollY
    let glanceUntil = 0
    let wasTalking = false
    let nodStart = -1
    let spin = 0 // extra turns of the clock hands while thinking (degrees of the minute hand)
    const moodW = [0, 0, 0, 0] // smoothed weight of each mood level (0 calm … 3 grumpy)
    let hipR = 0 // right hand on the hip (annoyed / grumpy)
    let seenRelief = faceState.relief
    const cue = { el: null, until: 0 } // a hero element Kairo is looking at (data-kairo)
    let prevBob = null
    let prevVy = 0
    let bellS = { x: 0, v: 0 } // bells and knob lag behind the body (follow-through)
    let knobS = { x: 0, v: 0 }
    let cueHop = -1 // start of the small excited bounce (tour link, each tour step)
    let tourOn = false
    let arriveHop = visible && !reduce ? performance.now() + 700 : -1 // a landing hop as it appears
    let idleKind = null // the time-of-day bit in progress (see kairoMoods.js)
    let idleStart = -1
    let nextIdle = performance.now() + 20000
    let idleV = 0 // smoothed 0..1 strength of that bit

    const wake = () => {
      // Waking up: a quick blink as the eyes open.
      if (sleep > 0.5) blinkStart = performance.now()
      lastInput = performance.now()
    }
    const onMove = (e) => {
      pointer = { x: e.clientX, y: e.clientY }
      wake()
    }
    const onLeave = () => (pointer = null)
    const onScroll = () => {
      if (window.scrollY > lastScrollY + 2) glanceUntil = performance.now() + 1200
      lastScrollY = window.scrollY
      wake()
    }
    const onRing = () => {
      wake()
      ringStart = performance.now()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', wake)
    window.addEventListener('touchstart', wake, { passive: true })
    // Hero elements: look at them on hover or focus and say a line once (never while busy or moody).
    const onCue = (e) => {
      const el = e.target.closest?.('[data-kairo]')
      const id = el?.dataset.kairo
      if (!el || !visible || (id === 'chat' && e.type !== 'focusin')) return
      if (faceState.thinking || faceState.talking || faceState.mood > 0) return
      const now = performance.now()
      if (!reduce) {
        cue.el = el
        cue.until = e.pointerType === 'touch' ? now + 2500 : Infinity // held until it loses hover or focus
        // Once per cue: hovering the link's child nodes fires pointerover again, and the line may still be waiting for a free bubble.
        if (!reactedCues.has(id) && cueText(id, shownCues)) {
          reactedCues.add(id)
          if (id === 'tour') cueHop = now
          if (id === 'chat') nodStart = now
        }
      }
      const text = cueText(id, shownCues)
      if (text && !bubbleOn.current) {
        shownCues.add(id)
        say(text, 3500)
      }
    }
    const onCueEnd = (e) => {
      // Moving between children of the same element is not leaving it.
      if (cue.el && cue.el === e.target.closest?.('[data-kairo]') && !cue.el.contains(e.relatedTarget)) cue.el = null
    }
    // The guided tour (Tour.jsx): park in the corner, look at the step's element and say its line.
    let tourSide = 'right'
    let dockTimer = 0
    const park = (side) => {
      // Phones: Kairo stands in the tour bar's own slot (Tour.jsx .tour-kairo), always on the right.
      const slot = isNarrow() && document.querySelector('.tour-kairo')
      if (slot) {
        const r = slot.getBoundingClientRect()
        const h = Math.round(Math.min(r.height, r.width / 0.8))
        tourSide = 'right'
        return { side: 'right', h, x: Math.round(r.left + (r.width - h * 0.8) / 2), y: Math.round(r.bottom - h) }
      }
      tourSide = side
      const bar = document.querySelector('.tour')?.offsetHeight ?? 90
      return { side, ...dockPose(window.innerWidth, window.innerHeight, bar, side) }
    }
    let startLoop = () => {} // set below, once the animation loop exists
    const onTour = (e) => {
      startLoop()
      const { line, target } = e.detail
      const el = target ? document.querySelector(target) : null
      const box = el?.getBoundingClientRect()
      const side = dockSide(box ? box.left + box.width / 2 : null, window.innerWidth)
      const now = performance.now()
      if (!tourOn) {
        // Fly over from where Kairo stands in the hero.
        tourOn = true
        const from = root.current.parentElement.getBoundingClientRect()
        setDock({ side, h: from.height, x: from.left, y: from.top })
        if (!reduce) {
          setLanding(true)
          dockTimer = setTimeout(() => {
            setLanding(false)
            setDock(park(side))
          }, 60)
        } else setDock(park(side))
      } else setDock(park(side))
      cue.el = el
      cue.until = el ? Infinity : 0
      if (!reduce) cueHop = now
      say(line, 600000) // stays until the next step replaces it (or the tour ends)
    }
    const onTourEnd = () => {
      tourOn = false
      clearTimeout(dockTimer)
      setLanding(false)
      setDock(null)
      cue.el = null
      say(null)
    }
    // Also on kairo-tour-layout (Tour.jsx), once a resize has re-rendered the bar for the new width.
    const onResize = () => tourOn && setDock(park(tourSide))
    window.addEventListener('kairo-tour', onTour)
    window.addEventListener('kairo-tour-end', onTourEnd)
    window.addEventListener('resize', onResize)
    window.addEventListener('kairo-tour-layout', onResize)
    document.addEventListener('pointerover', onCue)
    document.addEventListener('focusin', onCue)
    document.addEventListener('pointerout', onCueEnd)
    document.addEventListener('focusout', onCueEnd)
    window.addEventListener('tick-ring', onRing)
    document.addEventListener('pointerleave', onLeave)

    const smooth = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed))
    // Every setAttribute on an SVG element invalidates its layout, even when the value is the same,
    // so only write values that changed. Numbers are rounded first (0.01 of a viewBox unit is far
    // below a pixel) so eased values that are still creeping toward their target stop writing.
    const written = new WeakMap()
    const set = (el, name, value) => {
      if (!el) return
      let seen = written.get(el)
      if (!seen) written.set(el, (seen = {}))
      const v = String(value)
      if (seen[name] === v) return
      seen[name] = v
      el.setAttribute(name, v)
    }
    const r2 = (x) => Math.round(x * 100) / 100
    const r3 = (x) => Math.round(x * 1000) / 1000
    const setArm = (refs, raw) => {
      const p = raw.map(r2)
      const d = armD(p)
      set(refs.ink.current, 'd', d)
      set(refs.core.current, 'd', d)
      set(refs.glove.current, 'transform', gloveT(p))
    }
    let last = performance.now()

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const t = now / 1000
      const svg = root.current
      if (!svg) return

      // Dozing: after SLEEP_MS without input (never while the chat is busy).
      const busy = faceState.thinking || faceState.talking || ringStart >= 0
      if (busy) lastInput = now
      // Slow to nod off, quick to wake.
      const drowsy = now - lastInput > SLEEP_MS
      sleep = smooth(sleep, drowsy ? 1 : 0, dt, drowsy ? 1.5 : 8)

      // Mood: cools down one level after a quiet spell; each level's weight eases in and out.
      if (faceState.mood > 0 && now - faceState.moodAt > COOL_MS) {
        faceState.mood -= 1
        faceState.moodAt = now
      }
      moodW.forEach((w, i) => (moodW[i] = smooth(w, faceState.mood === i ? 1 : 0, dt, 6)))
      const [, w1, w2, w3] = moodW
      hipR = smooth(hipR, faceState.mood >= 2 ? 1 : 0, dt, 5)

      think = smooth(think, faceState.thinking ? 1 : 0, dt, 8)

      // Time-of-day bits: now and then, only while calm (not busy, in a mood, dozing or waving).
      const calm = visible && !reduce && !busy && faceState.mood === 0 && sleep < 0.1 && waveStart < 0
      if (idleStart < 0 && calm && now > nextIdle) {
        idleKind = moodForHour(new Date().getHours())
        if (idleKind) idleStart = now
        nextIdle = now + (idleKind ? IDLE[idleKind].every * (0.75 + Math.random() * 0.5) : 60000)
      }
      let idleEnv = 0
      if (idleStart >= 0) {
        const k = (now - idleStart) / IDLE[idleKind].dur
        if (k >= 1 || !calm) idleStart = -1
        else idleEnv = Math.sin(k * Math.PI) ** 0.7
      }
      idleV = smooth(idleV, idleEnv, dt, 10)
      const yawn = idleKind === 'late' ? idleV : 0
      const stretch = idleKind === 'morning' ? idleV : 0
      const wrist = idleKind === 'lunch' ? idleV : 0

      // Eyes: look toward the cursor (in screen space), glance up while thinking, read along
      // while talking, and look down after the particles while the page scrolls.
      let tx = Math.sin(t * 0.5) * 0.4
      let ty = Math.sin(t * 0.37) * 0.2
      const aim = (px, py) => {
        const box = svg.getBoundingClientRect()
        const dx = px - (box.left + box.width * 0.5)
        const dy = py - (box.top + box.height * 0.38)
        const len = Math.hypot(dx, dy) || 1
        const k = Math.min(1, len / 220)
        tx = (dx / len) * k
        ty = (dy / len) * k
      }
      if (faceState.thinking) {
        tx = 0.5
        ty = -0.9
      } else if (faceState.talking) {
        tx = Math.sin(t * 2.6) * 0.7
        ty = 0.35
      } else if (cue.el?.isConnected && now < cue.until) {
        const b = cue.el.getBoundingClientRect()
        aim(b.left + b.width / 2, b.top + b.height / 2)
      } else if (now < glanceUntil) {
        tx = -0.25
        ty = 1
      } else if (wrist > 0.05) {
        tx = -0.6
        ty = 0.9
      } else if (sleep > 0.5) {
        tx = 0
        ty = 0.4
      } else if (pointer) {
        aim(pointer.x, pointer.y)
      }
      // Eyes never sit perfectly still: every second or two they flick a little off target.
      if (now > nextJump) {
        jitter.x = (Math.random() - 0.5) * 0.3
        jitter.y = (Math.random() - 0.5) * 0.2
        nextJump = now + 700 + Math.random() * 2000
      }
      if (!reduce && !faceState.thinking && !faceState.talking && sleep < 0.5) {
        tx += jitter.x
        ty += jitter.y
      }
      look.x = smooth(look.x, tx, dt, 12)
      look.y = smooth(look.y, ty, dt, 12)

      // Blink (time-based).
      if (blinkStart < 0 && now > nextBlink) blinkStart = now
      let lid = 1
      if (blinkStart >= 0) {
        const k = (now - blinkStart) / 160
        if (k >= 1) {
          blinkStart = -1
          nextBlink = now + (Math.random() < 0.2 ? 120 : 2500 + Math.random() * 3500)
        } else lid = 1 - Math.sin(k * Math.PI) * 0.92
      }
      // Dozing closes the eyes; a grumpy glare narrows them.
      lid = Math.min(lid, 1 - sleep * 0.92, 1 - w3 * 0.3, 1 - yawn * 0.7, 1 - stretch * 0.6)
      EYES.forEach((e, i) => {
        set(r.eyes[i].current, 'transform', `translate(${e.x} ${e.y}) scale(1 ${r3(lid)}) translate(${-e.x} ${-e.y})`)
        set(r.pupils[i].current, 'transform', `translate(${r2(look.x * 8)} ${r2(look.y * 11)})`)
      })

      // Brows (left, right): [lift, tilt]. Thinking raises one; confused tilts; annoyed and
      // grumpy pull them down into a V.
      const browL = [-3 * think + 2 * w1 + 3 * w2 + 6 * w3, 8 * w1 + 12 * w2 + 24 * w3]
      const browR = [-11 * think - 9 * w1 + 3 * w2 + 6 * w3, -6 * think - 4 * w1 - 12 * w2 - 24 * w3]
      set(r.brows[0].current, 'transform', `translate(0 ${r2(browL[0])}) rotate(${r2(browL[1])} 128 116)`)
      set(r.brows[1].current, 'transform', `translate(0 ${r2(browR[0])}) rotate(${r2(browR[1])} 192 116)`)

      // Cheeks flush and an angry red glow spreads over the dial when grumpy.
      r.cheeks.forEach((c) => {
        set(c.current, 'opacity', (0.45 + 0.45 * w3).toFixed(2))
        set(c.current, 'rx', (11 + 4 * w3).toFixed(1))
      })
      set(r.tint.current, 'opacity', (0.2 * w3 * (0.85 + 0.15 * Math.sin(t * 6))).toFixed(3))

      // Mouth: the smile flattens into a frown as the mood sours; "hmm" squiggle while thinking;
      // the open mouth while talking.
      talk = faceState.talking
        ? Math.max(0.15, 0.55 + 0.45 * Math.sin(t * 15) * Math.sin(t * 4.7))
        : smooth(talk, 0, dt, 12)
      talk = Math.max(talk, yawn * 0.9, stretch * 0.5) // yawns and stretches open the mouth
      const open = talk > 0.05
      set(r.open.current, 'transform', `translate(160 203) scale(1 ${r3(talk)}) translate(-160 -203)`)
      set(r.open.current, 'opacity', open ? 1 : 0)
      const cy = 226 - 12 * w1 - 32 * w2 - 40 * w3
      set(r.smile.current, 'd', `M134,${r2(203 + 3 * (w2 + w3))} Q160,${r2(cy)} 186,${r2(203 + 3 * (w2 + w3))}`)
      set(r.smile.current, 'opacity', open ? 0 : (1 - think).toFixed(2))
      set(r.hmm.current, 'opacity', open ? 0 : think.toFixed(2))

      // Thought dots pulse above the head while thinking; "?" pops up when confused.
      const dotsO = think.toFixed(2)
      if (r.dots.current) {
        set(r.dots.current, 'opacity', dotsO)
        // Hidden (opacity 0): leave the children alone until it shows again.
        if (dotsO !== '0.00')
          [...r.dots.current.children].forEach((c, i) => {
            const pulse = reduce ? 1 : Math.max(0, Math.sin(t * 4 - i * 0.9))
            set(c, 'opacity', (0.35 + 0.65 * pulse).toFixed(2))
          })
      }
      set(r.q.current, 'opacity', w1.toFixed(2))
      set(
        r.q.current,
        'transform',
        `translate(254 70) scale(${(w1 * (1 + (reduce ? 0 : 0.08 * Math.sin(t * 4)))).toFixed(3)})`,
      )

      // Steam puffs from the bells when grumpy.
      const steamO = w3.toFixed(2)
      if (r.steam.current) {
        set(r.steam.current, 'opacity', steamO)
        // Hidden (opacity 0): leave the children alone until it shows again.
        if (steamO !== '0.00')
          [...r.steam.current.children].forEach((c, i) => {
            const side = i < 3 ? -1 : 1
            const k = reduce ? 0.4 : (t * 0.9 + (i % 3) / 3) % 1
            set(c, 'cx', (160 + side * 74 + side * k * 26).toFixed(1))
            set(c, 'cy', (62 - k * 44).toFixed(1))
            set(c, 'r', (4 + k * 8).toFixed(1))
            set(c, 'opacity', (Math.sin(k * Math.PI) * 0.8).toFixed(2))
          })
      }

      // A nod once an answer has been typed out.
      if (wasTalking && !faceState.talking && !reduce) nodStart = now
      wasTalking = faceState.talking
      let nod = 0
      if (nodStart >= 0) {
        const k = (now - nodStart) / 700
        if (k >= 1) nodStart = -1
        else nod = Math.sin(k * Math.PI * 2) ** 2 * (1 - k) * 7
      }

      // Relief after a bad mood: a happy hop and a wave.
      let hop = 0
      let squash = 1
      const jump = (k, h) => {
        const p = jumpPose(k, h)
        hop += p.y
        squash *= p.sy
      }
      if (faceState.relief !== seenRelief) {
        seenRelief = faceState.relief
        waveStart = now
      }
      const rk = (now - faceState.relief) / 700
      if (faceState.relief && !reduce) jump(rk, 16)
      if (cueHop >= 0) {
        const k = (now - cueHop) / 600
        if (k >= 1) cueHop = -1
        else jump(k, 10)
      }
      if (arriveHop >= 0) {
        const k = (now - arriveHop) / 700
        if (k >= 1) arriveHop = -1
        else jump(k, 14)
      }

      // Ringing: the hammer rattles between the bells, the body shakes, ring marks flash.
      // Grumpy Kairo rattles its alarm in short angry bursts.
      let ring = 0
      if (ringStart >= 0) {
        const k = (now - ringStart) / RING_MS
        if (k >= 1) ringStart = -1
        else ring = reduce ? 0 : 1 - k * k
      }
      const phase = t % 3
      const burst = reduce || phase > 0.35 ? 0 : Math.sin((phase / 0.35) * Math.PI) * 0.7 * w3
      const shakeK = Math.max(ring, burst)
      set(r.rings.current, 'opacity', (ring > 0 ? (0.5 + 0.5 * Math.sin(t * 50)) * ring : 0).toFixed(2))

      // Waving: on arrival, every so often, and a little while talking (not while dozing or
      // with hands on hips).
      if (sleep > 0.1 || faceState.mood >= 2) nextWave = now + 4000
      if (visible && waveStart < 0 && now > nextWave) {
        waveStart = now
        nextWave = now + 14000 + Math.random() * 6000
      }
      let wave = 0
      if (waveStart >= 0 && now >= waveStart) {
        const k = (now - waveStart) / 2200
        if (k >= 1) waveStart = -1
        else wave = Math.sin(k * Math.PI)
      }
      const armAngle =
        (wave * Math.sin(t * 11) * 22 + (faceState.talking ? Math.sin(t * 5) * 6 : 0) + 10 * stretch) * (1 - hipR)
      set(r.arm.current, 'transform', `rotate(${r2(armAngle)} 256 168)`)

      // Arms: right hand to the hip when annoyed; left hand up to the chin while thinking.
      setArm(right, lerpPose(POSE.rightWave, POSE.rightHip, hipR))
      // Left arm: hip, chin (thinking, or a glance at the wrist), or up for a stretch.
      const armUp = Math.max(think, wrist * 0.8)
      const chin = lerpPose(lerpPose(POSE.leftHip, POSE.leftChin, armUp), POSE.leftUp, stretch)
      // At rest the left arm is never still: a slow sway at the shoulder, a wrist flick, and a small
      // swing against the waving hand (all off with reduced motion or once the arm is raised).
      const rest = reduce ? 0 : (1 - armUp) * (1 - stretch) * (1 - sleep * 0.7)
      const sway =
        rest *
        (Math.sin(t * 1.7 + 1) * 3.5 +
          Math.sin(t * 0.9) * 1.5 -
          wave * Math.sin(t * 11 + 2) * 7 +
          (faceState.talking ? Math.sin(t * 4.2) * 3 : 0))
      const flick = rest * Math.sin(t * 2.3 + 0.5) * 7
      const leftPose = chin.slice()
      leftPose[10] += flick
      setArm(left[0], leftPose)
      setArm(left[1], leftPose)
      // The arm is drawn in front of the body in every pose, so the whole hand shows on the hip.
      set(r.leftFront.current, 'transform', `rotate(${sway.toFixed(2)} 66 200)`)
      set(r.leftFront.current, 'opacity', 1)
      set(r.leftBack.current, 'opacity', 0)

      // Idle bounce: the body bobs (slow breathing while dozing) and the legs stretch to stay
      // planted. Head tilts: sideways when confused, a little back while thinking.
      const bob = reduce ? 0 : Math.sin(t * (2.2 - sleep * 1.4)) * 3 + nod + hop - 10 * stretch
      // Follow-through: the body's push (change in vertical speed) kicks the bells and the knob.
      if (dt > 0.001 && prevBob !== null) {
        const vy = (bob - prevBob) / dt
        const kick = prevVy - vy // up (negative speed) droops the bells, a landing flicks them up
        bellS = springStep(bellS, kick, dt, 200, 9)
        knobS = springStep(knobS, kick * 1.6, dt, 120, 6, 20)
        prevVy = vy
      }
      prevBob = bob
      set(r.bells[0].current, 'transform', `rotate(${r2(-bellS.x)} 96 96) rotate(-28 96 82)`)
      set(r.bells[1].current, 'transform', `rotate(${r2(bellS.x)} 224 96) rotate(28 224 82)`)
      const shake = Math.sin(t * 70) * 3 * shakeK
      const tilt = Math.sin(t * 45) * 2.5 * shakeK + 7 * w1 - 4 * think - 4 * yawn
      set(
        r.body.current,
        'transform',
        `translate(${r2(shake)} ${r2(bob)}) rotate(${r2(tilt)} 160 175) translate(160 280) scale(${r3(1 / Math.sqrt(squash))} ${r3(squash)}) translate(-160 -280)`,
      )
      r.legs.forEach((leg, i) => {
        set(leg.current, 'x1', r2((i ? 182 : 138) + shake))
        set(leg.current, 'y1', r2(268 + bob))
      })
      const rattle = shakeK > 0 ? Math.sin(t * 60) * 20 * shakeK : wave > 0.2 ? Math.sin(t * 40) * 10 : 0
      set(r.hammer.current, 'transform', `rotate(${r2(rattle + knobS.x)} 160 70)`)

      // Floating "z"s while dozing.
      const zzzO = sleep.toFixed(2)
      if (r.zzz.current) {
        set(r.zzz.current, 'opacity', zzzO)
        // Hidden (opacity 0): leave the children alone until it shows again.
        if (zzzO !== '0.00')
          [...r.zzz.current.children].forEach((z, i) => {
            const k = reduce ? 0.3 + i * 0.25 : (t * 0.45 + i / 3) % 1
            set(z, 'transform', `translate(${r2(232 + k * 26 + i * 4)} ${r2(84 - k * 60)}) scale(${r3(0.6 + k * 0.7)})`)
            set(z, 'opacity', Math.sin(k * Math.PI).toFixed(2))
          })
      }

      // Real local time on the dial. While thinking the hands spin ("processing"), then run on
      // to the next full turn so they settle back on the real time.
      if (faceState.thinking && !reduce) spin += dt * 540 * think
      else if (spin) {
        const target = Math.ceil(spin / 360 - 0.001) * 360
        spin = smooth(spin, target, dt, 6)
        if (Math.abs(target - spin) < 0.5) spin = 0
      }
      const d = new Date()
      const min = d.getMinutes() + d.getSeconds() / 60
      const hr = (d.getHours() % 12) + min / 60
      // Each second the minute hand gives a small mechanical tick.
      const sec = d.getSeconds()
      if (sec !== lastSec) {
        lastSec = sec
        tickAt = now
      }
      const tick = reduce || spin ? 0 : tickWobble(now - tickAt)
      set(r.minute.current, 'transform', `rotate(${r2(min * 6 + spin + tick)} ${C.x} ${C.y})`)
      set(r.hour.current, 'transform', `rotate(${r2(hr * 30 + spin / 12)} ${C.x} ${C.y})`)

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    // Kairo stands in the hero, so once that has scrolled away there is nothing to animate. Pause
    // then (the tour parks Kairo in the corner, so it runs for the whole tour) and carry on when it
    // is near the screen again.
    let running = true
    startLoop = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting || tourOn) startLoop()
        else if (running) {
          running = false
          cancelAnimationFrame(raf)
        }
      },
      { rootMargin: '100px' },
    )
    if (root.current) io.observe(root.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('kairo-tour', onTour)
      window.removeEventListener('kairo-tour-end', onTourEnd)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('kairo-tour-layout', onResize)
      clearTimeout(dockTimer)
      window.removeEventListener('keydown', wake)
      window.removeEventListener('touchstart', wake)
      document.removeEventListener('pointerover', onCue)
      document.removeEventListener('focusin', onCue)
      document.removeEventListener('pointerout', onCueEnd)
      document.removeEventListener('focusout', onCueEnd)
      window.removeEventListener('tick-ring', onRing)
      document.removeEventListener('pointerleave', onLeave)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduce])

  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    const big = i % 3 === 0
    const r1 = big ? 70 : 75
    return (
      <line
        key={i}
        x1={C.x + Math.sin(a) * r1}
        y1={C.y - Math.cos(a) * r1}
        x2={C.x + Math.sin(a) * 82}
        y2={C.y - Math.cos(a) * 82}
        stroke={INK}
        strokeWidth={big ? 5 : 3}
        strokeLinecap="round"
      />
    )
  })

  // With the orb as the avatar (and not touring), the click target, focus ring and speech bubble
  // follow the orb's size instead of Kairo's drawing.
  const orbMode = hideArt && !dock
  const dockClass = dock ? ` is-touring is-${dock.side}${landing ? ' is-landing' : ''}${reduce ? ' is-still' : ''}` : ''
  const dockStyle = dock
    ? { left: 0, top: 0, bottom: 'auto', height: dock.h, transform: `translate(${dock.x}px, ${dock.y}px)` }
    : undefined

  return (
    <>
      <div
        className={`mascot${visible ? ' is-visible' : ''}${hideArt ? ' is-orb' : ''}${dockClass}`}
        style={dockStyle}
        aria-hidden="true"
      >
        <svg ref={root} viewBox="0 0 320 400" className="mascot-svg">
          <defs>
            <linearGradient id="tick-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'rgb(var(--tick-a-rgb))' }} />
              <stop offset="1" style={{ stopColor: 'rgb(var(--tick-b-rgb))' }} />
            </linearGradient>
            <radialGradient id="tick-dial" cx="0.45" cy="0.4" r="0.7">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="1" stopColor="#f3e6cc" />
            </radialGradient>
            <radialGradient id="tick-floor">
              <stop offset="0" style={{ stopColor: 'rgb(var(--tick-a-rgb))' }} stopOpacity="0.55" />
              <stop offset="0.6" style={{ stopColor: 'rgb(var(--tick-b-rgb))' }} stopOpacity="0.18" />
              <stop offset="1" style={{ stopColor: 'rgb(var(--tick-b-rgb))' }} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="tick-angry">
              <stop offset="0" stopColor="#ef4444" stopOpacity="0.3" />
              <stop offset="1" stopColor="#ef4444" stopOpacity="1" />
            </radialGradient>
            <pattern id="tick-scan" width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="4" height="1.4" fill="#ffffff" opacity="0.18" />
            </pattern>
            <clipPath id="tick-clip">
              <circle cx={C.x} cy={C.y} r="105" />
            </clipPath>
          </defs>

          {/* Light pool where Kairo stands on the chat box */}
          <ellipse cx="160" cy="366" rx="86" ry="11" fill="url(#tick-floor)" />
          {/* Legs + shoes (outside the bobbing body so the feet stay planted) */}
          <line
            ref={r.legs[0]}
            x1="138"
            y1="268"
            x2="132"
            y2="348"
            stroke={INK}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <line
            ref={r.legs[1]}
            x1="182"
            y1="268"
            x2="188"
            y2="348"
            stroke={INK}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M108,360 Q108,342 130,343 Q148,344 148,360 Z"
            style={{ fill: 'rgb(var(--shoe-rgb))' }}
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M172,360 Q172,344 190,343 Q212,342 212,360 Z"
            style={{ fill: 'rgb(var(--shoe-rgb))' }}
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
          />

          <g ref={r.body}>
            {/* Steam puffs from the bells (grumpy) */}
            <g ref={r.steam} opacity="0" fill="#e2e8f0">
              {Array.from({ length: 6 }, (_, i) => (
                <circle key={i} r="4" />
              ))}
            </g>
            {/* Bells + hammer */}
            <g ref={r.bells[0]} transform="rotate(-28 96 82)">
              <path
                d="M64,96 A32,32 0 0 1 128,96 Z"
                fill="url(#tick-body)"
                stroke={INK}
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <circle cx="96" cy="60" r="5" fill={INK} />
            </g>
            <g ref={r.bells[1]} transform="rotate(28 224 82)">
              <path
                d="M192,96 A32,32 0 0 1 256,96 Z"
                fill="url(#tick-body)"
                stroke={INK}
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <circle cx="224" cy="60" r="5" fill={INK} />
            </g>
            <g ref={r.hammer}>
              <line x1="160" y1="70" x2="160" y2="46" stroke={INK} strokeWidth="5" strokeLinecap="round" />
              <circle cx="160" cy="42" r="7" style={{ fill: 'rgb(var(--shoe-rgb))' }} stroke={INK} strokeWidth="4" />
            </g>
            {/* Ring marks beside the bells (shown while the alarm rings) */}
            <g
              ref={r.rings}
              opacity="0"
              style={{ stroke: 'rgb(var(--shoe-rgb))' }}
              strokeWidth="4"
              strokeLinecap="round"
            >
              <path d="M52,70 L38,62 M50,86 L34,86 M58,54 L48,42" />
              <path d="M268,70 L282,62 M270,86 L286,86 M262,54 L272,42" />
            </g>

            {/* Left arm, behind the body: hand on hip */}
            <g ref={r.leftBack}>
              <Arm pose={POSE.leftHip} refs={left[0]} />
            </g>

            {/* Body + dial */}
            <circle cx={C.x} cy={C.y} r="105" fill="url(#tick-body)" stroke={INK} strokeWidth="6" />
            <circle cx={C.x} cy={C.y} r="88" fill="url(#tick-dial)" stroke={INK} strokeWidth="4" />
            {/* Angry red glow over the dial (grumpy) */}
            <circle ref={r.tint} cx={C.x} cy={C.y} r="86" fill="url(#tick-angry)" opacity="0" />
            {ticks}
            {/* Clock hands show the real time; the centre pin doubles as the nose */}
            <line
              ref={r.hour}
              x1={C.x}
              y1={C.y}
              x2={C.x}
              y2={C.y - 40}
              style={{ stroke: 'rgb(var(--tick-b-rgb))' }}
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.55"
            />
            <line
              ref={r.minute}
              x1={C.x}
              y1={C.y}
              x2={C.x}
              y2={C.y - 62}
              style={{ stroke: 'rgb(var(--tick-b-rgb))' }}
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.55"
            />

            {/* Cheeks */}
            <ellipse ref={r.cheeks[0]} cx="104" cy="196" rx="11" ry="6" fill="#fb7185" opacity="0.45" />
            <ellipse ref={r.cheeks[1]} cx="216" cy="196" rx="11" ry="6" fill="#fb7185" opacity="0.45" />

            {/* Brows */}
            <path
              ref={r.brows[0]}
              d="M110,121 Q128,111 146,121"
              fill="none"
              stroke={INK}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              ref={r.brows[1]}
              d="M174,121 Q192,111 210,121"
              fill="none"
              stroke={INK}
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Eyes */}
            {EYES.map((e, i) => (
              <g key={i} ref={r.eyes[i]}>
                <ellipse cx={e.x} cy={e.y} rx="21" ry="27" fill="#fff" stroke={INK} strokeWidth="4.5" />
                <g ref={r.pupils[i]}>
                  <ellipse cx={e.x} cy={e.y + 3} rx="10" ry="13" fill={INK} />
                  <circle cx={e.x - 3} cy={e.y - 3} r="3.5" fill="#fff" />
                </g>
              </g>
            ))}
            <circle cx={C.x} cy={C.y} r="6" fill={INK} />

            {/* Mouth: smile (turns into a frown with the mood), "hmm" squiggle, open "talking" mouth */}
            <path
              ref={r.smile}
              d="M134,203 Q160,226 186,203"
              fill="none"
              stroke={INK}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              ref={r.hmm}
              d="M138,212 Q149,203 160,211 Q171,219 182,209"
              fill="none"
              stroke={INK}
              strokeWidth="5"
              strokeLinecap="round"
              opacity="0"
            />
            <g ref={r.open} opacity="0">
              <path
                d="M134,203 Q160,246 186,203 Z"
                fill="#4a0d16"
                stroke={INK}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <ellipse cx="160" cy="221" rx="11" ry="6" fill="#fb7185" />
            </g>

            {/* Hologram scanlines over the body */}
            <rect x="40" y="60" width="240" height="240" fill="url(#tick-scan)" clipPath="url(#tick-clip)" />

            {/* Left arm, in front of the body: hand on chin (thinking) */}
            <g ref={r.leftFront} opacity="0">
              <Arm pose={POSE.leftHip} refs={left[1]} />
            </g>

            {/* Right arm: waving, or hand on hip */}
            <g ref={r.arm}>
              <Arm pose={POSE.rightWave} refs={right} />
            </g>

            {/* Thought dots (thinking) and a "?" (confused) */}
            <g ref={r.dots} opacity="0" style={{ fill: 'rgb(var(--glass-pale-rgb))' }}>
              <circle cx="206" cy="40" r="5" />
              <circle cx="224" cy="25" r="6.5" />
              <circle cx="246" cy="13" r="8" />
            </g>
            <g ref={r.q} opacity="0">
              <text
                textAnchor="middle"
                y="14"
                style={{ fill: 'var(--amber)' }}
                fontFamily="system-ui, sans-serif"
                fontWeight="800"
                fontSize="44"
              >
                ?
              </text>
            </g>

            {/* Click target: ring the alarm and open the time-of-day picker */}
            <circle
              ref={hitRef}
              className="mascot-hit"
              data-cursor={hideArt ? 'colours' : 'alarm'}
              cx={C.x}
              cy={C.y - 20 - (orbMode ? ORB_HIT_DY : 0)}
              r={orbMode ? ORB_HIT_R : 125}
              fill="transparent"
              onClick={(e) => togglePicker(e.currentTarget)}
            />
          </g>

          {/* "z"s that float up while Kairo dozes */}
          <g
            ref={r.zzz}
            opacity="0"
            style={{ fill: 'rgb(var(--glass-pale-rgb))' }}
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="22"
          >
            <text>z</text>
            <text>z</text>
            <text>z</text>
          </g>
        </svg>
      </div>
      {/* The whole drawing is aria-hidden, so the keyboard route to the picker is a real button over it
        (same footprint as the speech bubble's wrapper). The mouse still uses the circle. */}
      {visible && (
        <div className={`mascot-bubble-anchor${dockClass}`} style={dockStyle}>
          <button
            ref={keyBtn}
            type="button"
            className={`mascot-key${orbMode ? ' is-orb' : ''}`}
            aria-label="Change colours (time of day)"
            aria-haspopup="true"
            aria-expanded={!!picker}
            onClick={() => togglePicker(hitRef.current)}
          />
        </div>
      )}
      {bubble && (visible || dock) && (
        <div
          className={`mascot-bubble-anchor is-say${reduce ? ' is-still' : ''}${orbMode ? ' is-orb' : ''}${dockClass}`}
          style={dockStyle}
        >
          {/* Not a live region on the tour: the tour bar announces the line (one live region). */}
          <div className="mascot-bubble" role={dock ? undefined : 'status'}>
            <span>{bubble}</span>
            <button type="button" aria-label="Dismiss" onClick={() => say(null)}>
              ×
            </button>
          </div>
        </div>
      )}
      {picker && visible && createPortal(<ThemePicker at={picker} onClose={closePicker} />, document.body)}
    </>
  )
}
