import * as THREE from 'three'
import { profile } from '../../data.js'
import { globePoint } from '../../opening/land.js'
import { themeState } from '../../theme.js'
import { namePoints, wordPoints } from './letters.js'
import { orbPalette, paintOrbs, paintStars, starPalette } from './palette.js'
import { STREAKS, TRAIL } from './shaders.js'

// { name: [array, values per point] } → a geometry
function geometry(attributes) {
  const g = new THREE.BufferGeometry()
  for (const [name, [data, size]] of Object.entries(attributes))
    g.setAttribute(name, new THREE.BufferAttribute(data, size))
  return g
}

// The name's particles. Besides the two layouts of the name, each one knows where it starts (a shell
// round the middle; after the opening, a globe with most of its dots on land) and where it lands on a
// card and in the Contact word later in the journey.
export function nameGeometry(wide, globe) {
  const { a, b, delay, count } = namePoints(profile.name.toUpperCase().split(' '), wide ? 10000 : 6000)
  const start = new Float32Array(count * 3)
  const land = new Float32Array(count)
  const rand = new Float32Array(count)
  const cardSel = new Float32Array(count)
  const uv = new Float32Array(count * 2)
  const off = new Float32Array(count * 3)
  const word = new Float32Array(count * 2)
  const wordPts = wordPoints(document.querySelector('.contact-title em')?.textContent?.trim() || 'hello')
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const R = 1.7 + (Math.random() - 0.5) * 0.18
    if (globe) {
      land[i] = Math.random() < 0.88 ? 1 : 0
      const size = 1.7 * (0.99 + Math.random() * 0.02)
      start.set(
        globePoint(!!land[i]).map((v) => v * size),
        i * 3,
      )
    } else start.set([Math.cos(golden * i) * r * R, y * R, Math.sin(golden * i) * r * R], i * 3)
    rand[i] = Math.random()
    cardSel[i] = Math.random()
    // 55% land on the card's outline, the rest inside it.
    let u
    let v
    if (Math.random() < 0.55) {
      const side = Math.random() * 4
      const t = Math.random()
      ;[u, v] = side < 1 ? [t, 0] : side < 2 ? [1, t] : side < 3 ? [t, 1] : [0, t]
    } else {
      u = Math.random()
      v = Math.random()
    }
    uv.set([u, v], i * 2)
    off.set([Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1], i * 3)
    if (wordPts.length) word.set(wordPts[i % wordPts.length], i * 2)
  }
  return geometry({
    position: [a, 3],
    aTarget: [b, 3],
    aStart: [start, 3],
    aLand: [land, 1],
    aRand: [rand, 1],
    aDelay: [delay, 1],
    aCardSel: [cardSel, 1],
    aUV: [uv, 2],
    aOff: [off, 3],
    aWord: [word, 2],
  })
}

export function starGeometry(wide) {
  const count = wide ? 26000 : 9000
  const pos = new Float32Array(count * 3)
  const rand = new Float32Array(count)
  const color = new Float32Array(count * 3)
  const pick = new Float32Array(count * 2)
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
  for (let i = 0; i < count; i++) {
    if (i % 5 < 3) {
      // 60%: a dense, slightly tilted galaxy band across the middle.
      const x = (Math.random() - 0.5) * 36
      pos.set([x, gauss() * 0.9 + x * 0.06 - 0.3, -9 + Math.random() * 9], i * 3)
    } else {
      pos.set([(Math.random() - 0.5) * 36, (Math.random() - 0.5) * 20, -10 + Math.random() * 11], i * 3)
    }
    rand[i] = Math.random()
    pick[i * 2] = Math.random() < 0.45 ? 0 : 1
    pick[i * 2 + 1] = Math.random()
  }
  paintStars(color, pick, starPalette(themeState.colors))
  const g = geometry({ position: [pos, 3], aColor: [color, 3], aRand: [rand, 1] })
  g.userData.pick = pick
  return g
}

// Large soft lights scattered behind the stars.
export function orbGeometry(wide) {
  const count = wide ? 160 : 60
  const pos = new Float32Array(count * 3)
  const rand = new Float32Array(count)
  const color = new Float32Array(count * 3)
  const pick = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * 36, (Math.random() - 0.5) * 20, -10 + Math.random() * 7], i * 3)
    rand[i] = Math.random()
    pick[i] = Math.random()
  }
  paintOrbs(color, pick, orbPalette(themeState.colors))
  const g = geometry({ position: [pos, 3], aColor: [color, 3], aRand: [rand, 1] })
  g.userData.pick = pick
  return g
}

// Shooting stars: each a trail of points behind a moving head.
export function streakGeometry() {
  const n = STREAKS * TRAIL
  const id = new Float32Array(n)
  const t = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    id[i] = Math.floor(i / TRAIL)
    t[i] = (i % TRAIL) / (TRAIL - 1)
  }
  return geometry({ position: [new Float32Array(n * 3), 3], aId: [id, 1], aT: [t, 1] })
}
