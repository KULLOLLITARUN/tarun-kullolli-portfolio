import { useEffect, useRef } from 'react'
import { clamp01, easeInOutCubic, randUnit, rnd, smoothstep, TAU } from '../math.js'
import { curve, fillWindow, heroOrb, trail } from '../orb/flight.js'
import { orbController } from '../orb/orbController.js'
import { themeState } from '../theme.js'

// The orb turns into Kairo the clock for the tour on a computer. When the tour starts, particles lift off
// the orb's shell and fly to the parked clock, which fades in as they land (--kairo-form, read by
// .mascot.is-touring in styles.css). When the tour ends they fly back and the orb is there again. When
// Kairo leaves by himself (`bye`, Tour.jsx) the clock fades out as they lift off it, and phones and tablets
// have this flight too: there the clock is back in the hero when they land ('kairo-home'). One full-window
// canvas, drawn only while they fly. Decorative (aria-hidden).

const COUNT = 800
const DURATION = 1.9 // seconds for the whole flight
const SPREAD = 0.4 // they leave over this fraction of it, so they stream
const TILT = -0.28 // the orb's own tilt
// Kairo's body in the drawing (KairoArt.jsx, 320 x 400): the dial's centre and the body's radius.
const BODY = { x: 0.5, y: 175 / 400, r: 105 / 400 }

const setForm = (p) => document.documentElement.style.setProperty('--kairo-form', smoothstep(0.55, 0.95, p).toFixed(3))

export default function OrbToClock({ orb: hasOrb }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const size = {}
    const release = fillWindow(canvas, ctx, size)

    let parts = []
    let ink = ''
    let blend = 'lighter'
    let p = 0 // 0 = the orb (on a phone: Kairo's place in the hero), 1 = all of it is Kairo
    let goal = 0
    let raf = 0
    let last = 0
    let clock = null // the parked clock: its body's centre and the drawing's height (px)
    let spot = null // phones: Kairo's place, measured from the hero's corner

    const body = (el) => {
      const m = el?.getBoundingClientRect()
      return m?.height ? { x: m.left + m.width * BODY.x, y: m.top + m.height * BODY.y, h: m.height } : null
    }
    const findClock = () => {
      clock = body(document.querySelector('.mascot.is-touring')) ?? clock
    }
    // Where they fly to. From far down the page that is thousands of pixels up, too far to see them go,
    // so it is never more than half a screen above the window.
    const home = () => {
      let at = heroOrb()
      if (!hasOrb) {
        const hero = document.getElementById('top')?.getBoundingClientRect()
        at = hero && spot && { x: hero.left + spot.x, y: hero.top + spot.y, r: spot.h * BODY.r }
      }
      return at && { ...at, y: Math.max(at.y, -size.h / 2) }
    }

    // From a random point on the orb's shell (turned as the orb is now) to somewhere on Kairo's body.
    // `sway` is how far their paths swing out sideways.
    const build = (sway = 0.35) => {
      const [cy, sy] = [Math.cos(orbController.yaw), Math.sin(orbController.yaw)]
      const [cp, sp] = [Math.cos(TILT), Math.sin(TILT)]
      parts = Array.from({ length: COUNT }, () => {
        const v = randUnit()
        const z = -v[0] * sy + v[2] * cy
        const near = 1 / (1 - (v[1] * sp + z * cp) * 0.12)
        const r = Math.sqrt(Math.random()) * BODY.r
        const a = rnd(0, TAU)
        return {
          ox: (v[0] * cy + v[2] * sy) * near,
          oy: (v[1] * cp - z * sp) * near,
          kx: Math.cos(a) * r, // as a fraction of the drawing's height
          ky: Math.sin(a) * r,
          delay: Math.random() * SPREAD,
          bend: rnd(-sway, sway),
          size: rnd(0.8, 2),
          a: rnd(0.5, 1),
        }
      })
      // Light on the dark themes; on Day's light page the dark accent as it is.
      const { shell, accent, light } = themeState.colors
      ink = (light ? accent : (shell ?? accent)).map((c) => Math.round(light ? c : c + (255 - c) * 0.35)).join(',')
      blend = light ? 'source-over' : 'lighter'
    }

    const draw = (orb) => {
      ctx.globalCompositeOperation = blend
      ctx.lineCap = 'round'
      for (const q of parts) {
        const k = clamp01((p - q.delay) / (1 - SPREAD))
        if (k >= 1) continue // already part of Kairo
        const at = (k) =>
          curve(
            orb.x + q.ox * orb.r,
            orb.y + q.oy * orb.r,
            clock.x + q.kx * clock.h,
            clock.y + q.ky * clock.h,
            easeInOutCubic(k),
            Math.sin(k * Math.PI) * q.bend,
          )
        const [x, y] = at(k)
        ctx.beginPath()
        if (k <= 0) {
          // Still on the shell: the orb is fading out, so a dot holds its place until its turn.
          ctx.fillStyle = `rgba(${ink},${q.a * 0.7})`
          ctx.arc(x, y, q.size * 0.8, 0, TAU)
          ctx.fill()
          continue
        }
        ctx.strokeStyle = `rgba(${ink},${q.a * clamp01(k / 0.12) * clamp01((1 - k) / 0.18)})`
        ctx.lineWidth = q.size
        ctx.moveTo(...trail(at(Math.max(0, k - 0.05)), [x, y]))
        ctx.lineTo(x, y)
        ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    const frame = (now) => {
      const step = Math.min((now - last) / 1000, 0.05) / DURATION
      last = now
      p = goal > p ? Math.min(goal, p + step) : Math.max(goal, p - step)
      findClock()
      const orb = home()
      ctx.clearRect(0, 0, size.w, size.h)
      if (orb && clock) draw(orb)
      setForm(p)
      if (p !== goal) {
        raf = requestAnimationFrame(frame)
        return
      }
      raf = 0
      canvas.style.display = 'none'
      if (goal === 0) land()
    }
    const land = () => {
      document.documentElement.style.removeProperty('--kairo-form')
      window.dispatchEvent(new Event('kairo-home'))
    }
    const flyTo = (to) => {
      if (goal === to) return // a later stop of the same tour
      goal = to
      if (to === 1) {
        if (p === 0) build()
        setForm(p) // before the clock appears, so it starts out unseen
      }
      canvas.style.display = 'block'
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const onTour = () => {
      if (hasOrb) return flyTo(1)
      // On a phone the drawing itself flies into the tour bar (useTourDock.js).
      const at = body(document.querySelector('.mascot:not(.is-touring)'))
      const hero = document.getElementById('top')?.getBoundingClientRect()
      if (at && hero) spot = { x: at.x - hero.left, y: at.y - hero.top, h: at.h }
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
        canvas.style.display = 'none'
        document.documentElement.style.removeProperty('--kairo-form')
      }
      p = goal = 1
    }
    const onEnd = ({ detail }) => {
      if (goal === 0) return
      if (!hasOrb && !detail.bye) {
        p = goal = 0
        return
      }
      findClock() // it may have moved since it was built, and the colours may have changed
      if (p === 1) build(detail.bye ? 0.08 : undefined) // goodbye goes up, not out
      flyTo(0)
    }
    window.addEventListener('kairo-tour', onTour)
    window.addEventListener('kairo-tour-end', onEnd)

    return () => {
      window.removeEventListener('kairo-tour', onTour)
      window.removeEventListener('kairo-tour-end', onEnd)
      cancelAnimationFrame(raf)
      release()
      if (raf && goal === 0)
        land() // cut short: Kairo must not stay behind
      else document.documentElement.style.removeProperty('--kairo-form')
    }
  }, [hasOrb])

  return <canvas ref={ref} className="orb-gather" aria-hidden="true" />
}
