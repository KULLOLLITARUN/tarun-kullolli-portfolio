import { TAU } from '../math.js'
import { circle, light, mix, rgba, RING, WHITE } from './brush.js'

// "Welcome" in the middle of a dial: the tunnel's rings (film.js) seen flat, which then fly open. The 3D scene
// loads while it shows, which keeps the page's main thread busy, so nothing here is drawn frame by frame: each
// piece is painted once, and the browser moves and fades it on its own thread (only `opacity`, `transform` and
// `rotate` are animated). Lengths are the film's.

const MAX_DPR = 2
const WORD = 'Welcome'
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const FOREVER = { duration: 60_000, iterations: Infinity }
const OPEN_MS = 480

// A square picture round the middle of `host`, `size` units wide.
function piece(host, size, unit, maxDpr, paint) {
  const canvas = document.createElement('canvas')
  const scale = unit * Math.min(maxDpr, Math.max(1, window.devicePixelRatio))
  canvas.width = canvas.height = Math.ceil(size * scale)
  canvas.style.setProperty('--size', size)
  const g = canvas.getContext('2d')
  g.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
  paint(g)
  host.append(canvas)
  return canvas
}

const appear = (el, delay, duration, transform) =>
  el.animate([{ opacity: 0, transform }, { opacity: 1 }], { delay, duration, easing: EASE, fill: 'both' })
const turn = (el, radiansPerSecond) => el.animate({ rotate: ['0rad', `${radiansPerSecond * 60}rad`] }, FOREVER)

// The dial, from the outside in: how each ring is painted, when it appears (ms) and from what size, and how
// fast it turns (radians a second).
const DIAL = [
  {
    // Large and faint, so a screen with small pixels gains nothing from a sharper one.
    size: 1500,
    maxDpr: 1,
    delay: 260,
    from: 1.35,
    speed: 0.05,
    paint(g, colour) {
      for (const [radius, width, alpha, parts] of [
        [452, 1.5, 0.55, 3],
        [540, 16, 0.17, 4],
        [655, 1.5, 0.4, 3],
        [720, 26, 0.12, 3],
      ])
        for (let i = 0; i < parts; i++) {
          const start = (i / parts) * TAU + radius
          circle(g, radius, width, rgba(colour, alpha), start, start + (TAU / parts) * 0.55)
        }
    },
  },
  {
    size: 820,
    delay: 180,
    from: 1.25,
    speed: -0.12,
    paint(g, colour, pale) {
      for (let i = 0; i < 150; i++) {
        const start = (i / 150) * TAU
        if (i % 25 < 17) circle(g, 372, 9, rgba(colour, 0.6), start, start + 0.022)
      }
      for (const start of [0.2, 2.5, 4.4]) circle(g, 392, 1.6, rgba(pale, 0.55), start, start + 1.1)
    },
  },
  {
    size: 700,
    delay: 120,
    from: 1.2,
    speed: 0.2,
    paint(g, colour, pale) {
      for (const [start, length] of [
        [0.1, 0.8],
        [1.25, 0.35],
        [2.1, 1.15],
        [3.8, 0.5],
        [4.75, 0.95],
      ]) {
        circle(g, 315, 30, rgba(colour, 0.26), start, start + length)
        circle(g, 331, 2.4, rgba(pale, 0.85), start, start + length)
        circle(g, 299, 1, rgba(colour, 0.4), start, start + length)
      }
    },
  },
  {
    size: 580,
    delay: 60,
    from: 1.15,
    speed: -0.16,
    paint(g, colour, pale) {
      for (let i = 0; i < 120; i++) {
        const long = i % 10 === 0
        g.lineWidth = long ? 2.6 : 1.3
        g.strokeStyle = long ? rgba(pale, 1) : rgba(colour, 0.75)
        g.beginPath()
        g.moveTo(long ? 252 : 260, 0)
        g.lineTo(272, 0)
        g.stroke()
        g.rotate(TAU / 120)
      }
    },
  },
  {
    // The light runs once round as its ring appears, then keeps circling slowly. The film draws this ring
    // lighting up and flying open, so this one only fades.
    lights: true,
    size: 560,
    delay: 0,
    from: 1,
    turns: -1,
    speed: 1.7,
    paint(g, colour) {
      circle(g, RING, 2, rgba(colour, 0.65))
      circle(g, RING, 13, rgba(colour, 0.07))
      light(g, RING, 6, 4.2, colour)
    },
  },
  {
    size: 440,
    delay: 40,
    from: 0.8,
    speed: -0.5,
    paint(g, colour, pale) {
      for (const [start, length] of [
        [0, 1.7],
        [2.2, 0.9],
        [3.7, 2],
      ])
        circle(g, 198, 1.4, rgba(pale, 0.5), start, start + length)
    },
  },
]

// Puts it in `host` and starts it; `unit` is one unit in CSS pixels. Returns how it leaves: once the ring has
// lit up (`lightMs`), the dial flies open round the visitor, its outer rings first.
export function showWelcome(host, colour, unit) {
  host.replaceChildren()
  const pale = mix(colour, WHITE, 0.55)

  const rings = DIAL.map(({ size, maxDpr = MAX_DPR, delay, from, speed, turns = -0.2 * Math.sign(speed), paint }) => {
    const ring = piece(host, size, unit, maxDpr, (g) => paint(g, colour, pale))
    appear(ring, delay, 900, `scale(${from}) rotate(${turns}turn)`)
    turn(ring, speed)
    return ring
  })

  const word = document.createElement('p')
  for (const [i, letter] of [...WORD].entries()) {
    const el = document.createElement('span')
    el.textContent = letter
    word.append(el)
    appear(el, 260 + i * 60, 500, 'translateY(0.3em)')
  }
  host.append(word)

  const open = (el, delay, scale, duration) =>
    el.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: `scale(${scale})` },
      ],
      { delay, duration, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)', fill: 'both' },
    )
  return (lightMs) => {
    for (const [i, ring] of rings.entries())
      if (DIAL[i].lights) ring.animate({ opacity: 0 }, { duration: lightMs, easing: 'ease-in', fill: 'both' })
      else open(ring, lightMs - 100 + i * 20, 3.4, OPEN_MS)
    open(word, lightMs - 60, 1.5, 240)
  }
}
