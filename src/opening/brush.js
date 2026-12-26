import { TAU } from '../math.js'

// 2D pieces of "Welcome" (welcome.js) and the film (film.js), drawn round the canvas's origin.

export const WHITE = [255, 255, 255]
export const RING = 226 // the radius of the lit ring round the word

export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${Math.max(0, a).toFixed(3)})`

export function glow(g, radius, colour, alpha) {
  if (alpha <= 0.004) return
  const fill = g.createRadialGradient(0, 0, 0, 0, 0, radius)
  fill.addColorStop(0, rgba(colour, alpha))
  fill.addColorStop(0.4, rgba(colour, alpha * 0.35))
  fill.addColorStop(1, rgba(colour, 0))
  g.fillStyle = fill
  g.fillRect(-radius, -radius, radius * 2, radius * 2)
}

export function circle(g, radius, width, style, from = 0, to = TAU) {
  g.lineWidth = width
  g.strokeStyle = style
  g.beginPath()
  g.arc(0, 0, radius, from, to)
  g.stroke()
}

// A light running round a circle: a bright head at angle 0, and a tail that fades over `span` radians behind it.
export function light(g, radius, width, span, colour) {
  const steps = 160
  for (let i = 0; i < steps; i++) {
    const k = i / steps
    const from = span * (k - 1)
    const to = from + span / steps + 0.002
    const strength = k ** 2.4 * Math.min(1, (1 - k) / 0.03) // the last of it fades, so the head is not cut off
    const c = mix(colour, WHITE, k ** 3 * 0.9)
    circle(g, radius, width * 0.55, rgba(c, strength), from, to)
    circle(g, radius, width * 1.7, rgba(c, strength * 0.28), from, to)
    circle(g, radius, width * 4.5, rgba(c, strength * 0.07), from, to)
  }
  const far = width * 5
  const head = g.createRadialGradient(radius, 0, 0, radius, 0, far)
  head.addColorStop(0, rgba(WHITE, 0.95))
  head.addColorStop(0.18, rgba(mix(colour, WHITE, 0.6), 0.55))
  head.addColorStop(1, rgba(colour, 0))
  g.fillStyle = head
  g.fillRect(radius - far, -far, far * 2, far * 2)
}
