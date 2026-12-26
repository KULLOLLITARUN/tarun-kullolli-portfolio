import { clamp01, rnd, smoothstep, TAU } from '../math.js'
import { themeState } from '../theme.js'
import { circle, comet, glow, mix, rgba, RING, WHITE } from './brush.js'
import { createInk } from './ink.js'
import { GLOBE_SPIN, opening } from './state.js'
import { showWelcome } from './welcome.js'

// Draws the opening: "Welcome" in a ring (welcome.js), the ring thrown open, a tunnel of light, and the globe at its
// end. The globe's dots are the name's own particles (NameField.jsx), drawn by the scene above this canvas.
// Lengths are in units of the globe (its radius is GLOBE), from the globe's middle.

// Seconds. The word is complete at 1 s and stays readable until the ring lights up.
const AT = {
  lit: 1.75, // the ring lights up; waits here until the particle scene is ready
  burst: 2.05,
  travel: [2, 4.5],
  globe: [3.2, 4.5],
  comet: [4.15, 5],
  fly: 4.95, // the globe lets go of its dots
  end: 6.45, // its rim is out
}
const MAX_WAIT_S = 3 // for the particle scene
const MAX_TOTAL_S = 10 // until the globe lets go: a computer too slow for the film gets the page instead
const MAX_DPR = 1.5

const GLOBE = 260
const FOCAL = 430
const FAR = 15
const TRIP = 17 // how deep the tunnel is
const FACING = (-66 * Math.PI) / 180 // the side of the globe that faces the visitor when it lets go

const during = ([from, to], t) => clamp01((t - from) / (to - from))
// How far along the tunnel (0…1): off slowly, faster, and slowing down at the globe.
const travelled = (t) => smoothstep(0, 1, during(AT.travel, t) ** 1.35)

// Broken rings at their own depth: thin lines, wide glassy blocks and rows of ticks.
const createRings = () =>
  Array.from({ length: 250 }, (_, i) => {
    const pick = Math.random()
    const kind = pick < 0.2 ? 'block' : pick < 0.48 ? 'ticks' : 'line'
    const [width, length, strength, spread] = {
      block: [rnd(0.09, 0.28), rnd(0.3, 1.1), rnd(0.3, 0.7), rnd(0.1, 1.2)],
      ticks: [rnd(0.04, 0.08), rnd(0.8, 2.6), rnd(0.5, 1), rnd(0, 0.9)],
      line: [rnd(0.012, 0.04), rnd(0.7, 4.6), rnd(0.5, 1), rnd(0, 0.9)],
    }[kind]
    return {
      kind,
      width,
      length,
      strength,
      radius: rnd(0.6, 1) + spread,
      depth: 0.5 + (i / 250) ** 0.92 * (TRIP + 1.2),
      angle: rnd(0, TAU),
      spin: rnd(-1.1, 1.1),
      bright: Math.random() > 0.7,
    }
  })

const createStreaks = () =>
  Array.from({ length: 1700 }, () => {
    const angle = rnd(0, TAU)
    return {
      x: Math.cos(angle),
      y: Math.sin(angle),
      depth: rnd(0.4, TRIP + 5),
      radius: 0.4 + Math.random() ** 1.4 * 3,
      length: rnd(0.5, 1.7),
      width: rnd(1, 2.6),
      strength: rnd(0.35, 1),
    }
  })

// The ring lights up, just before it is thrown open.
function drawFlash(g, t, colour) {
  const alpha = smoothstep(AT.lit, AT.burst, t) * (1 - smoothstep(AT.burst, AT.burst + 0.15, t))
  if (alpha <= 0) return
  circle(g, RING, 46, rgba(colour, 0.12 * alpha))
  circle(g, RING, 24, rgba(colour, 0.3 * alpha))
  circle(g, RING, 11, rgba(mix(colour, WHITE, 0.45), 0.95 * alpha))
}

// The dark ball behind the dots, and its rim.
function drawGlobe(g, radius, colour, alpha) {
  if (radius <= 1 || alpha <= 0) return
  const disc = (fill) => {
    g.fillStyle = fill
    g.beginPath()
    g.arc(0, 0, radius, 0, TAU)
    g.fill()
  }
  g.globalCompositeOperation = 'source-over'
  disc(rgba([1, 6, 16], 0.94 * alpha))
  g.globalCompositeOperation = 'lighter'
  const haze = g.createRadialGradient(0, 0, radius * 0.55, 0, 0, radius)
  haze.addColorStop(0, rgba(colour, 0.04 * alpha))
  haze.addColorStop(1, rgba(colour, 0.42 * alpha))
  disc(haze)
  circle(g, radius, radius * 0.13, rgba(colour, 0.09 * alpha))
  circle(g, radius, radius * 0.05, rgba(colour, 0.2 * alpha))
  circle(g, radius, 2.2, rgba(mix(colour, WHITE, 0.45), 0.95 * alpha))
  glow(g, radius * 2, colour, 0.3 * alpha)
}

// ---- The tunnel, drawn by the graphics card (ink.js). `reach` is the distance to the screen's corner. ----

function drawTunnel(ink, { rings, streaks }, t, colour, reach) {
  const [start, stop] = [AT.burst, AT.travel[1]]
  const shown = smoothstep(start - 0.05, start + 0.25, t) * (1 - smoothstep(stop - 0.15, stop + 0.25, t))
  if (shown <= 0) return
  const at = TRIP * travelled(t)
  const speed = clamp01((travelled(t + 0.02) - travelled(t - 0.02)) * 24)
  const pale = mix(colour, WHITE, 0.72)
  const bright = mix(colour, WHITE, 0.32)

  for (const q of rings) {
    const depth = q.depth - at
    if (depth < 0.16 || depth > FAR) continue
    const scale = FOCAL / depth
    const r = q.radius * scale
    const w = Math.max(1.3, q.width * scale)
    if (r - w > reach) continue
    const near = clamp01(1 - (depth - 0.3) / 1.9)
    const fade = (1 - smoothstep(FAR * 0.6, FAR, depth)) * smoothstep(0.16, 0.7, depth) * (1 - 0.55 * near)
    const al = q.strength * shown * fade
    const c = mix(q.bright ? bright : colour, pale, near * 0.55)
    const a = q.angle + q.spin * (t - 1) * 1.3
    const b = a + q.length
    if (q.kind === 'ticks') for (let k = a; k < b; k += 0.085) ink.arc(r, r + w, k, k + 0.05, c, al * 0.8)
    else if (q.kind === 'block') {
      ink.arc(r, r + w, a, b, c, al * 0.25, al * 0.75)
      ink.arc(r + w, r + w + Math.max(1.2, w * 0.06), a, b, bright, al)
    } else {
      ink.arc(r, r + w, a, b, c, al)
      ink.arc(r + w, r + w * 3.4, a, b, colour, al * 0.22, 0)
      ink.arc(r - w * 2.4, r, a, b, colour, 0, al * 0.22)
    }
  }

  for (const q of streaks) {
    const depth = q.depth - at
    if (depth < 0.12 || depth > FAR) continue
    const head = (q.radius * FOCAL) / depth
    const tail = (q.radius * FOCAL) / (depth + q.length * (0.12 + 2.2 * speed))
    if (tail > reach) continue
    const al = q.strength * shown * (1 - smoothstep(FAR * 0.5, FAR, depth)) * (0.3 + 0.7 * speed)
    const w = q.width * Math.min(2, 0.7 + 1 / depth)
    ink.line(q.x * tail, q.y * tail, q.x * head, q.y * head, w, pale, al * 0.05, al)
  }

  // "Welcome"'s ring, thrown open past the edges.
  const k = clamp01((t - AT.burst) / 0.65)
  if (k > 0 && k < 1) {
    const r = RING * (1 + 7.5 * k ** 1.6)
    const w = 7 + 60 * k
    const al = 0.85 * (1 - k) ** 0.8
    ink.arc(r - w, r, 0, TAU, bright, 0, al)
    ink.arc(r, r + w, 0, TAU, bright, al, 0)
  }
}

// Plays the film on `canvas`, with "Welcome" in `host` above it. onStart: "Welcome" is moving, so the
// particle scene may load; onFly: the globe has let go of its dots, so the page may come in; onEnd: the
// last of it has faded; onFail: it cannot go on. Returns a function that stops it.
export function playOpening(canvas, host, { onStart, onFly, onEnd, onFail }) {
  const g = canvas.getContext('2d')
  const ink = createInk()
  if (!g || !ink) {
    onFail()
    return () => {}
  }
  const tunnel = { rings: createRings(), streaks: createStreaks() }

  let view
  const fit = () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight]
    const dpr = Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio))
    // The globe on screen: the scene's shell of particles, 1.725 of its 6.306 units of height, and
    // smaller where the window is too narrow for the name (NameField.jsx, places).
    const unit = h / 6.306
    const k = (1.725 * unit * Math.min(1, ((w / unit) * 0.84) / 10)) / GLOBE
    host.style.setProperty('--unit', `${k}px`)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    view = { w: canvas.width, h: canvas.height, unit: k, k: k * dpr, reach: Math.hypot(w / 2, h * 0.55) / k }
    ink.fit(view.w, view.h, view.k)
  }
  fit()
  window.addEventListener('resize', fit)

  const draw = (t) => {
    const colour = themeState.colors.tunnel
    const { w, h, k, reach } = view
    const flown = t - AT.fly
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'copy'
    g.fillStyle = rgba([0, 0, 0], 1 - opening.sky)
    g.fillRect(0, 0, w, h)
    g.globalCompositeOperation = 'lighter'
    if (t < AT.travel[1] + 0.3) {
      ink.begin()
      drawTunnel(ink, tunnel, t, colour, reach)
      g.drawImage(ink.end(), 0, 0)
    }

    g.setTransform(k, 0, 0, k, w / 2, h * 0.45)
    const wake = 1 - smoothstep(-0.2, 0.5, flown)
    const trip = smoothstep(AT.burst, AT.burst + 0.3, t) * wake
    const lit = smoothstep(AT.lit, AT.burst, t) * (1 - smoothstep(AT.burst, AT.burst + 0.5, t))
    glow(g, 900, mix(colour, [0, 0, 90], 0.45), (0.16 * smoothstep(0, 0.5, t) + 0.12 * trip) * wake)
    glow(g, 420, colour, 0.5 * lit + 0.2 * trip)
    drawFlash(g, t, colour)

    const radius = GLOBE * opening.grow
    drawGlobe(g, radius, colour, 1 - smoothstep(0.25, AT.end - AT.fly, flown))
    const round = during(AT.comet, t)
    if (round > 0 && round < 1) {
      const alpha = smoothstep(0, 0.2, round) * (1 - smoothstep(0.7, 1, round))
      comet(g, radius * 1.08, -2.4 + round * 4.6, 0.12 + 0.5 * round, 9, colour, alpha, 0)
    }
  }

  let raf = 0
  let last = 0
  let frames = 0
  let leave = null
  let stars = 0
  let t = 0
  let waited = 0
  let total = 0
  let flown = false
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    const real = last ? Math.min((now - last) / 1000, 1) : 0
    last = now
    total += real
    // Started here, so that a page opened in a hidden tab keeps it for later.
    if (++frames === 1) leave = showWelcome(host, themeState.colors.tunnel, view.unit)
    if (frames === 3) onStart()
    // "Welcome" runs by the clock. After it, a stall pauses the film instead of skipping part of it.
    if (t < AT.lit) t = Math.min(AT.lit, t + real)
    else if (opening.ready) {
      if (t === AT.lit) leave((AT.burst - AT.lit) * 1000)
      t += Math.min(real, 0.1)
    } else waited += real
    if (waited > MAX_WAIT_S || (!flown && total > MAX_TOTAL_S)) return onFail()

    opening.grow = smoothstep(...AT.globe, t) ** 1.5
    opening.turn = FACING + (AT.fly - t) * GLOBE_SPIN
    // A little of the sky round the word once the scene is there, none in the tunnel, all of it as the dots leave.
    if (opening.ready) stars = Math.min(1, stars + real / 0.6)
    const start = 0.22 * smoothstep(0, 1, stars) * (1 - smoothstep(AT.burst, AT.burst + 0.3, t))
    opening.sky = start + smoothstep(-0.1, 1.2, t - AT.fly)
    draw(t)

    if (!flown && t >= AT.fly) {
      flown = true
      opening.on = false
      onFly()
    }
    if (t >= AT.end) onEnd()
  }
  raf = requestAnimationFrame(frame)

  return () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', fit)
    ink.dispose()
  }
}
