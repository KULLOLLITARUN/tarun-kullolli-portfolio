import { approach, clamp01, smoothstep } from '../../math.js'
import { partsOf, r2 } from './parts.js'

// The small Kairo's drawing (TimelineTick.jsx), in its own units.
export const VIEW = { w: 100, h: 130 }
export const DIAL = { x: 50, y: 58 }
export const SOLE = 124 // the bottom of the shoes

const STRIDE = 7 // px walked per radian of leg swing
const TOP_SPEED = 110 // px per second
const IGNITE = 0.25 // s between the line's flash and Kairo popping out of it
const POP = 0.6 // s to rise out of the line
const SINK = 0.35 // s to sink back in

// Ease-out with a little overshoot.
const backOut = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2

// Plays a CSS animation from its start again.
const replay = (el, name) => {
  el.classList.remove(name)
  void el.offsetWidth
  el.classList.add(name)
}

// Walks the small Kairo along the career timeline as the page scrolls. It pauses at every act, goes to
// the one under the mouse, and its clock runs behind until it reaches the last act, which is now;
// there it waves. Returns a function that stops it.
export function walk(host, { list, burst, reduce }) {
  const { part, set } = partsOf(host)
  let pos = null // px along the line
  let lastPos = 0
  let stride = 0
  let swing = 0
  let facing = 1
  let idle = 0 // s spent standing where it can wave
  let hovered = null // index of the act under the mouse
  // hidden → popping (rises out of the line) → shown → sinking → hidden
  let state = 'hidden'
  let popT = 0
  let burstDue = false

  const onOver = (e) => {
    if (e.pointerType !== 'mouse') return
    const act = e.target.closest?.('.act')
    hovered = act?.parentElement === list ? [...list.children].indexOf(act) : null
  }
  const onOut = (e) => {
    if (!list.contains(e.relatedTarget)) hovered = null
  }

  // The dots along the line, how far the visitor has read, and where Kairo belongs.
  const route = (acts) => {
    const vertical = acts.length > 1 && Math.abs(acts[1].offsetLeft - acts[0].offsetLeft) < 2
    // Matches .act::before (9px).
    const nodes = acts.map((a) => (vertical ? a.offsetTop + 8.5 : a.offsetLeft + 4.5))
    const { top, height } = list.getBoundingClientRect()
    const vh = window.innerHeight
    const read = vertical ? (vh * 0.6 - top) / Math.max(1, height * 0.75) : (vh * 0.8 - top) / (vh * 0.55)
    const p = reduce ? 1 : clamp01(read)
    const legs = nodes.length - 1
    let target = nodes[0]
    if (legs > 0) {
      const i = Math.min(legs - 1, Math.floor(p * legs))
      target = nodes[i] + (nodes[i + 1] - nodes[i]) * smoothstep(0, 1, p * legs - i)
    }
    if (hovered !== null && !reduce && nodes[hovered] !== undefined) target = nodes[hovered]
    return { vertical, nodes, p, target }
  }

  // Follows how much of the line the particles have drawn (--tl, particles/journey.js). Without them
  // Kairo is simply there. The gap between the two limits keeps a scroll that wobbles around the line
  // from replaying it. Returns how far out of the line Kairo is, 0…1.
  const pop = (dt, { vertical, target }) => {
    const drawn = list.style.getPropertyValue('--tl')
    if (drawn === '' || reduce) state = 'shown'
    else if (Number(drawn) >= 0.98 && (state === 'hidden' || state === 'sinking')) {
      if (state === 'hidden') {
        popT = -IGNITE
        burstDue = true
        replay(list, 'is-lit')
      }
      state = 'popping'
    } else if (Number(drawn) < 0.5 && (state === 'shown' || state === 'popping')) {
      state = 'sinking'
      list.classList.remove('is-lit')
    }

    if (state === 'popping') {
      popT = Math.min(POP, popT + dt)
      if (burstDue && popT >= 0) {
        burstDue = false
        const at = pos ?? target
        burst.style.translate = vertical ? `0.5px ${at}px` : `${at}px 0px`
        replay(burst, 'go')
      }
      if (popT === POP) state = 'shown'
    } else if (state === 'sinking') {
      popT = Math.max(0, popT - dt * (POP / SINK))
      if (popT === 0) state = 'hidden'
    }

    if (state === 'hidden') return 0
    if (state === 'popping') return backOut(clamp01(popT / POP))
    return state === 'sinking' ? clamp01(popT / POP) ** 2 : 1
  }

  // Puts the soles on the line (at the dot, on a phone's vertical line). While it rises, the part still
  // below the line is clipped away.
  const place = (rise, vertical) => {
    const w = host.offsetWidth
    const h = (w * VIEW.h) / VIEW.w
    const sole = (SOLE / VIEW.h) * h
    const below = (1 - rise) * h
    const x = vertical ? -w / 2 + 0.5 : pos - w / 2
    const y = (vertical ? pos - sole : -sole + 0.5) + below
    const cut = Math.max(0, Math.min(h, below + h - sole))
    host.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scaleX(${facing})`
    host.style.clipPath = rise >= 1 ? 'none' : `inset(0 0 ${cut.toFixed(1)}px 0)`
    host.style.opacity = state === 'hidden' || (state === 'popping' && popT < 0) ? '0' : '1'
  }

  let raf = 0
  let last = 0
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000 || 0, 0.05)
    last = now
    const acts = [...list.children]
    if (!acts.length) return
    const to = route(acts)
    const rise = pop(dt, to)

    // While hidden it waits where it will pop up. Once out it walks, easing in as it arrives.
    if (pos === null || reduce || state === 'hidden') pos = to.target
    else pos += Math.max(-TOP_SPEED, Math.min(TOP_SPEED, (to.target - pos) * 3)) * dt
    const dx = pos - lastPos
    lastPos = pos
    const moving = Math.abs(dx) > 0.04
    if (moving && !to.vertical) facing = Math.sign(dx)
    stride += Math.abs(dx) / STRIDE
    swing = moving ? Math.sin(stride) * 26 : approach(swing, 0, dt, 10)
    place(rise, to.vertical)

    set(part.leg0, 'transform', `rotate(${r2(swing)} 43 90)`)
    set(part.leg1, 'transform', `rotate(${r2(-swing)} 57 90)`)
    set(part.body, 'transform', `translate(0 ${moving ? r2(-Math.abs(Math.sin(stride)) * 3) : 0})`)
    set(part.pupils, 'transform', `translate(${moving ? 2.5 : 0} 0)`)

    // Ten hours behind at the first act, on time at the last.
    const [start, end] = [to.nodes[0], to.nodes.at(-1)]
    const lag = end > start ? ((end - pos) / (end - start)) * 600 : 0
    const d = new Date()
    const min = d.getMinutes() + d.getSeconds() / 60 - lag
    const hour = (d.getHours() % 12) + min / 60
    set(part.minute, 'transform', `rotate(${r2(min * 6)} ${DIAL.x} ${DIAL.y})`)
    set(part.hour, 'transform', `rotate(${r2(hour * 30)} ${DIAL.x} ${DIAL.y})`)

    idle = !moving && !reduce && (to.p >= 1 || hovered !== null) ? idle + dt : 0
    const k = idle % 5
    const wave = idle > 0.6 && k < 1.6 ? Math.sin((k / 1.6) * Math.PI) : 0
    set(part.arm, 'transform', `rotate(${r2(-wave * (30 + Math.sin(now / 90) * 18))} 80 60)`)

    raf = requestAnimationFrame(frame)
  }

  // It starts at once, so Kairo is in place even if the observer is slow. After that it only runs while
  // the timeline is near the screen.
  const run = () => {
    cancelAnimationFrame(raf)
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  run()
  const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? run() : cancelAnimationFrame(raf)), {
    rootMargin: '200px 0px',
  })
  io.observe(host.parentElement)
  list.addEventListener('pointerover', onOver)
  list.addEventListener('pointerout', onOut)
  return () => {
    io.disconnect()
    cancelAnimationFrame(raf)
    list.removeEventListener('pointerover', onOver)
    list.removeEventListener('pointerout', onOut)
    list.classList.remove('is-lit')
  }
}
