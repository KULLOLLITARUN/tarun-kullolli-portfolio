import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { approach, easeInOutCubic, smoothstep } from '../../math.js'
import { GLOBE_SPIN, opening } from '../../opening/state.js'
import { nameGeometry } from './geometry.js'
import { clearJourney, createJourney } from './journey.js'
import { TEXT_W } from './letters.js'
import { themeRGB } from './palette.js'
import { fragment, MAX_CARDS, MAX_PANELS, nameVertex } from './shaders.js'
import { MATERIAL, useUniforms } from './useUniforms.js'

const FORM_S = 3 // the name forms
const SPLIT_S = 1.6 // it moves aside
const SWEEP_S = 2.4 // one light sweep across it
const HURRY_S = 0.6 // forming and moving, once scrolling has ended the intro early
const CAN_HOVER = window.matchMedia('(hover: hover) and (pointer: fine)').matches

// Where a sweep's light is: it glides in, lingers across the letters and glides out.
const sweepX = (k) => -8 + 16 * (0.5 - 0.5 * Math.cos(Math.PI * k))

// The name's place during the intro (a), and after it has moved aside (b) until the real element has
// been measured. World units: the camera is at z = 10 with a 35° field of view.
function places({ width: w, height: h }, wide) {
  if (wide)
    return {
      a: { x: 0, y: h * 0.05, s: Math.min(1, (w * 0.84) / TEXT_W) },
      b: { x: -w * 0.25, y: h * 0.11, s: Math.min((w * 0.38) / TEXT_W, h * 0.05) },
    }
  return { a: { x: 0, y: h * 0.08, s: (w * 0.8) / TEXT_W }, b: { x: 0, y: h * 0.31, s: (w * 0.56) / TEXT_W } }
}

const vectors = (Type, n) => Array.from({ length: n }, () => new Type())
const themeColor = (name) => new THREE.Color().setRGB(...themeRGB(name))
const tmp = new THREE.Color()

// The name in particles: it forms, a golden light sweeps across, it moves aside and hands over to the
// crisp text (`anchor`). From then on its particles make the scroll journey (journey.js), and open up
// under the pointer when it hovers the name.
export default function NameField({ split, resolved, anchor, reduce, ndc, wide, onFormed, onSwept }) {
  const group = useRef()
  const material = useRef()
  const journey = useRef(null)
  const [globe] = useState(() => opening.on) // the opening hands over its globe of dots
  const state = useRef({
    time: 0,
    turn: 0, // the globe's
    progress: reduce ? 1 : 0, // forming
    split: reduce && split ? 1 : 0, // moving aside
    formed: false,
    swept: false,
    gold: null, // when each sweep began
    white: null,
    fade: 1,
    mouse: new THREE.Vector2(99, 99),
    spot: { k: 0, px: 0, py: 0, x: 0, y: 0, R: 1, r: 1, mask: '' },
  })

  const geometry = useMemo(() => nameGeometry(wide, globe), [wide, globe])
  useEffect(() => () => geometry.dispose(), [geometry])

  useEffect(() => () => journey.current?.dispose(), [])

  // The cards start hidden only while the journey drives them (.can-assemble in styles.css).
  useEffect(() => {
    if (reduce) return
    const name = anchor.current
    document.documentElement.classList.add('can-assemble')
    return () => {
      document.documentElement.classList.remove('can-assemble')
      clearJourney()
      if (name) Object.assign(name.style, { opacity: '', webkitMaskImage: '', maskImage: '' })
    }
  }, [reduce, anchor])

  const uniforms = useUniforms(() => ({
    uSize: { value: 30 },
    uProgress: { value: reduce ? 1 : 0 },
    uSplit: { value: 0 },
    uGlobe: { value: globe ? 1 : 0 },
    uTurn: { value: 0 },
    uGrow: { value: 1 },
    uTint: { value: new THREE.Color() },
    uFade: { value: 1 },
    uMouse: { value: new THREE.Vector2(99, 99) },
    uSpot: { value: new THREE.Vector4(0, 0, 1, 0) },
    uScanX: { value: 99 },
    uScanGold: { value: 1 },
    uGroupPos: { value: new THREE.Vector3() },
    uGroupScale: { value: 1 },
    uView: { value: new THREE.Vector2(1, 1) },
    uAccent: { value: themeColor('accent') },
    uGlass: { value: themeColor('glass') },
    uIce: { value: themeColor('glassSoft') },
    // Where the journey goes.
    uCount: { value: 0 },
    uRects: { value: vectors(THREE.Vector4, MAX_CARDS) },
    uTravel: { value: new Array(MAX_CARDS).fill(0) },
    uLate: { value: new Array(MAX_CARDS).fill(0) },
    uTl: { value: 0 },
    uLine: { value: new THREE.Vector4() },
    uDots: { value: vectors(THREE.Vector2, 4) },
    uDotCount: { value: 0 },
    uDotR: { value: 0.05 },
    uActs: { value: vectors(THREE.Vector4, 4) },
    uSkT: { value: 0 },
    uSk: { value: vectors(THREE.Vector4, MAX_PANELS) },
    uSkCum: { value: new Array(MAX_PANELS).fill(1) },
    uSkCount: { value: 0 },
    uCt: { value: 0 },
    uWord: { value: new THREE.Vector4() },
    uBtn: { value: vectors(THREE.Vector4, 2) },
    uBtnCount: { value: 0 },
  }))

  // Forms the name, then sends the two light sweeps across it: gold once it has formed, white as it
  // settles into place. After the white one the crisp name takes over.
  const intro = (u, s, dt) => {
    const early = resolved && !s.swept && !reduce
    if (early) {
      Object.assign(s, { hurry: true, swept: true, gold: null, white: -SWEEP_S })
      if (!s.progress) s.progress = s.split = 1 // nothing has flown yet: straight to the end
    }
    if (opening.on) s.time = 0
    if (!reduce && s.time > 0.2) s.progress = Math.min(1, s.progress + dt / (s.hurry ? HURRY_S : FORM_S))
    u.uProgress.value = s.progress
    if (!s.formed && s.progress >= 1) {
      s.formed = true
      if (!reduce && !s.hurry) s.gold = s.time
      onFormed()
    }
    s.split = split ? (reduce ? 1 : Math.min(1, s.split + dt / (s.hurry ? HURRY_S : SPLIT_S))) : 0

    let x = 99
    let gold = 1
    if (s.gold !== null && s.time - s.gold < SWEEP_S) x = sweepX((s.time - s.gold) / SWEEP_S)
    // It starts during the last 0.4 s of the move, so the two overlap a little.
    if (s.white === null && s.formed && s.split >= 0.75 && !reduce) s.white = s.time
    if (s.white !== null) {
      const k = (s.time - s.white) / SWEEP_S
      if (k < 1) {
        x = sweepX(k)
        gold = 0
      } else if (!s.swept) {
        s.swept = true
        onSwept()
      }
    }
    u.uScanX.value = x
    u.uScanGold.value = gold
  }

  // Round the pointer the crisp name opens up into dots: it gets a hole in its mask, and the particles
  // show in exactly that circle.
  const spotlight = (u, s, dt, { name, rect, canvas: c, viewport, at, later }) => {
    const { spot, mouse } = s
    let want = 0
    if (rect && ndc.current && mouse.x < 50) {
      const px = ((mouse.x * at.s + at.x) / viewport.width + 0.5) * c.width + c.left
      const py = (0.5 - (mouse.y * at.s + at.y) / viewport.height) * c.height + c.top
      const R = rect.height * 0.3 // about one letter
      const m = R * 0.5
      if (px > rect.left - m && px < rect.right + m && py > rect.top - m && py < rect.bottom + m) {
        want = 1
        Object.assign(spot, { px: px - rect.left, py: py - rect.top, x: mouse.x, y: mouse.y, R })
        spot.r = (R * viewport.width) / c.width / at.s
      }
    }
    spot.k = approach(spot.k, want, dt, 12)
    if (spot.k < 0.002) spot.k = 0
    u.uSpot.value.set(spot.x, spot.y, spot.r, spot.k)
    const mask =
      spot.k > 0
        ? `radial-gradient(circle ${spot.R.toFixed(1)}px at ${spot.px.toFixed(1)}px ${spot.py.toFixed(1)}px, rgba(0,0,0,${(1 - spot.k).toFixed(3)}) 55%, #000 100%)`
        : ''
    if (name && mask !== spot.mask) {
      later.push(() => Object.assign(name.style, { webkitMaskImage: mask, maskImage: mask }))
      spot.mask = mask
    }
  }

  useFrame(({ clock, gl, viewport }, delta) => {
    const dt = Math.min(delta, 0.05)
    const s = state.current
    const u = material.current.uniforms
    const later = [] // style changes, written once everything has been measured (journey.js)
    s.time += dt
    u.uTime.value = clock.elapsedTime
    u.uPixelRatio.value = gl.getPixelRatio()
    // A theme change blends over about 0.6 s.
    const k = 1 - Math.exp(-dt * 5)
    u.uAccent.value.lerp(tmp.setRGB(...themeRGB('accent')), k)
    u.uGlass.value.lerp(tmp.setRGB(...themeRGB('glass')), k)
    u.uIce.value.lerp(tmp.setRGB(...themeRGB('glassSoft')), k)

    intro(u, s, dt)
    if (globe && s.progress < 1) {
      s.turn = opening.on ? opening.turn : s.turn - dt * GLOBE_SPIN
      u.uTurn.value = s.turn
      u.uTint.value.setRGB(...themeRGB('tunnel')).lerp(tmp.setRGB(1, 1, 1), 0.6)
    }
    u.uGrow.value = opening.grow
    const e = easeInOutCubic(s.split)
    u.uSplit.value = wide ? e : 1 // narrow screens stack the name from the start

    // Once aside, the particles land exactly on the crisp name.
    const { a, b } = places(viewport, wide)
    const canvas = gl.domElement.getBoundingClientRect()
    const name = anchor.current
    let to = b
    let rect = null
    if (name) {
      const r = name.getBoundingClientRect()
      if (r.width > 0 && canvas.width > 0) {
        rect = r
        to = {
          x: ((r.left - canvas.left + r.width / 2) / canvas.width - 0.5) * viewport.width,
          y: -((r.top - canvas.top + r.height / 2) / canvas.height - 0.5) * viewport.height,
          s: ((r.width / canvas.width) * viewport.width) / TEXT_W,
        }
      }
    }
    // The canvas is fixed to the screen, so the intro has to scroll away with the hero itself.
    const scrolled = (window.scrollY / window.innerHeight) * viewport.height
    const at = {
      s: a.s + (to.s - a.s) * e,
      x: a.x + (to.x - a.x) * e,
      y: a.y + scrolled + (to.y - a.y - scrolled) * e,
    }
    group.current.scale.setScalar(at.s)
    group.current.position.set(at.x, at.y, 0)
    u.uGroupPos.value.set(at.x, at.y, 0)
    u.uGroupScale.value = at.s
    u.uView.value.set(viewport.width, viewport.height)

    // The journey starts once the crisp name has taken over. The name dissolves over the first half
    // screen of scrolling, and its particles take its place almost at once.
    const on = resolved && !reduce
    const dissolve = on ? smoothstep(0, window.innerHeight * 0.55, window.scrollY) : 0
    const appear = smoothstep(0, 0.12, dissolve)
    if (on && name) {
      const opacity = (1 - appear).toFixed(3)
      later.push(() => (name.style.opacity = opacity))
    }
    journey.current ??= createJourney()
    journey.current.update(u, { on, waiting: !resolved, dt, canvas, viewport, later })

    // At rest only the crisp name shows (a slow cross-fade, matching .hero-name).
    s.fade = resolved ? (reduce ? 0 : Math.max(0, s.fade - dt / 1.6)) : 1
    u.uFade.value = Math.max(s.fade, appear)

    if (ndc.current) {
      const x = ((ndc.current.x * viewport.width) / 2 - at.x) / at.s
      const y = ((ndc.current.y * viewport.height) / 2 - at.y) / at.s
      if (s.mouse.x > 50) s.mouse.set(x, y)
      s.mouse.set(approach(s.mouse.x, x, dt, 10), approach(s.mouse.y, y, dt, 10))
    } else s.mouse.set(99, 99)
    u.uMouse.value.copy(s.mouse)
    const hover = CAN_HOVER && on && dissolve < 0.02
    spotlight(u, s, dt, { name, rect: hover ? rect : null, canvas, viewport, at, later })
    group.current.visible = opening.grow > 0.01 && (u.uFade.value > 0.001 || s.spot.k > 0)

    for (const write of later) write()
  })

  return (
    <group ref={group}>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={material}
          vertexShader={nameVertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          {...MATERIAL}
        />
      </points>
    </group>
  )
}
