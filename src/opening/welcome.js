import { TAU } from '../math.js'
import { circle, comet, mix, rgba, RING, WHITE } from './brush.js'

// "Welcome" in its ring. The 3D scene loads while it shows, which keeps the page's main thread busy, so
// nothing here is drawn frame by frame: each piece is painted once, and the browser moves and fades it on
// its own thread (only `opacity`, `transform` and `rotate` are animated). Lengths are the film's (film.js).

const MAX_DPR = 2
const WORD = 'Welcome'
const EASE = 'cubic-bezier(0.33, 1, 0.68, 1)'
const FOREVER = { duration: 60_000, iterations: Infinity }
const LEAVE_MS = 140

// A square picture round the middle of `host`, `size` units wide.
function piece(host, size, unit, paint) {
  const canvas = document.createElement('canvas')
  const scale = unit * Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio))
  canvas.width = canvas.height = Math.ceil(size * scale)
  canvas.style.setProperty('--size', size)
  const g = canvas.getContext('2d')
  g.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
  paint(g)
  host.append(canvas)
  return canvas
}

const appear = (el, delay, duration, from = {}) =>
  el.animate([{ opacity: 0, ...from }, { opacity: 1 }], { delay, duration, easing: EASE, fill: 'both' })
const turn = (el, radiansPerSecond) => el.animate({ rotate: ['0rad', `${radiansPerSecond * 60}rad`] }, FOREVER)

// Puts it in `host` and starts it; `unit` is one unit in CSS pixels. Returns how it leaves: the brackets
// fade while the ring lights up (`lightMs`), then everything goes at once.
export function showWelcome(host, colour, unit) {
  host.replaceChildren()

  const brackets = piece(host, RING * 3 + 10, unit, (g) => {
    const far = RING * 1.5
    const near = far - 26
    g.lineWidth = 2.5
    g.strokeStyle = rgba(mix(colour, WHITE, 0.35), 0.85)
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.moveTo(far, near)
      g.lineTo(far, far)
      g.lineTo(near, far)
      g.stroke()
      g.rotate(TAU / 4)
    }
  })
  appear(brackets, 20, 330, { transform: 'scale(1.2)' })

  const inner = piece(host, RING * 2, unit, (g) => circle(g, RING * 0.85, 1.5, rgba(colour, 0.5), 0, 4.3))
  appear(inner, 0, 700)
  turn(inner, -0.9)
  const outer = piece(host, RING * 2.6, unit, (g) => circle(g, RING * 1.16, 3, rgba(colour, 0.6), 0, 1.2))
  appear(outer, 300, 400)
  turn(outer, 0.7)
  // The light runs once round as the ring appears, then keeps circling slowly.
  const ring = piece(host, RING * 2.6, unit, (g) => comet(g, RING, -TAU / 4, 1, 6, colour, 1, 0.32))
  appear(ring, 0, 700, { transform: 'rotate(-1turn)' })
  turn(ring, 2.4)

  const word = document.createElement('p')
  for (const [i, letter] of [...WORD].entries()) {
    const el = document.createElement('span')
    el.textContent = letter
    word.append(el)
    appear(el, 250 + i * 70, 350, { transform: 'translateY(0.25em)' })
  }
  host.append(word)

  return (lightMs) => {
    const out = { fill: 'both', easing: 'ease-in-out' }
    brackets.animate({ opacity: 0 }, { ...out, duration: lightMs })
    for (const el of [inner, outer, ring, word])
      el.animate({ opacity: 0 }, { ...out, delay: lightMs, duration: LEAVE_MS })
  }
}
