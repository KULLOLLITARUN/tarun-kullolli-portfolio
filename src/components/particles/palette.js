import * as THREE from 'three'
import { themeState } from '../../theme.js'

// Night (and the light Day theme) keep a multicolour sky. Every other theme paints its stars and the
// large soft orbs from its own colours, so the sky changes with it.
const NIGHT_STARS = ['#f4f4f5', '#a78bfa', '#60a5fa', '#f5b544', '#f472b6', '#38bdf8', '#fb7185']
const NIGHT_ORBS = ['#ff8577', '#7fa8ff', '#f5c56b', '#b394ff', '#fff1e0']
const keepsNight = (t) => t.id === 'night' || t.light
const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('')

export const starPalette = (t) =>
  keepsNight(t) ? NIGHT_STARS : ['#f4f4f5', ...[t.glass, t.glassSoft, t.accent, t.kicker, t.glassHi].map(hex)]
export const orbPalette = (t) =>
  keepsNight(t) ? NIGHT_ORBS : [...[t.accent, t.glass, t.kicker, t.glassHi].map(hex), '#fff1e0']

// Each point keeps its random `pick`, so it can be repainted when the theme changes. Stars have two:
// white or tinted, and which tint.
export function paintStars(color, pick, palette) {
  const cols = palette.map((h) => new THREE.Color(h))
  for (let i = 0; i < pick.length / 2; i++) {
    const c = pick[i * 2] === 0 ? cols[0] : cols[1 + Math.floor(pick[i * 2 + 1] * (cols.length - 1))]
    color.set([c.r, c.g, c.b], i * 3)
  }
}
export function paintOrbs(color, pick, palette) {
  const cols = palette.map((h) => new THREE.Color(h))
  for (let i = 0; i < pick.length; i++) {
    const c = cols[Math.floor(pick[i] * cols.length)]
    color.set([c.r, c.g, c.b], i * 3)
  }
}

// A theme colour as 0…1 RGB.
export const themeRGB = (name) => themeState.colors[name].map((v) => v / 255)
