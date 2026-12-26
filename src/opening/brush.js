import { TAU } from '../math.js'

// 2D pieces shared by "Welcome" (welcome.js) and the film (film.js), drawn round the canvas's origin.

export const WHITE = [255, 255, 255]
export const RING = 150 // the radius of the ring round the word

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

// A light running round a circle: a bright head, and a tail over `share` of the way round. `still` is how
// bright the tail's far end stays.
export function comet(g, radius, head, share, width, colour, alpha, still) {
  if (radius <= 0 || alpha <= 0 || share <= 0) return
  const span = Math.min(share, 0.998)
  const from = head - span * TAU
  const stroke = (w, power, base, top, white) => {
    const fill = g.createConicGradient(from, 0, 0)
    for (let i = 0; i <= 12; i++) {
      const k = (i / 12) ** power
      fill.addColorStop((i / 12) * span, rgba(mix(colour, WHITE, k * white), alpha * (base + k * (top - base))))
    }
    fill.addColorStop(Math.min(1, span + 0.001), rgba(colour, 0))
    circle(g, radius, w, fill, from, head)
  }
  stroke(width * 0.6, 2.6, still, 1, 0.75)
  stroke(width * 1.9, 5, 0, 0.9, 0.85)
  stroke(width * 3.2, 2.6, still * 0.2, 0.2, 0)
  stroke(width * 7, 3.5, 0, 0.12, 0)
}
