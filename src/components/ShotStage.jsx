import { Suspense, lazy, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Image, Lightformer, PerspectiveCamera, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { themeState } from '../theme.js'

// The case study's screenshot as a thin, lit glass slab (desktop only, loaded on demand by
// ProjectDetail.jsx). The real <img> stays in the page underneath for screen readers and search
// engines; this canvas is decoration (aria-hidden, no pointer events). It enters tilted back and
// settles flat, then the edge under the pointer presses away.
// Rendering is on demand: frames are drawn only while something moves.

// Tunable values (leva sliders in development, see ShotTuner.jsx).
const TUNE = {
  enterMs: 900, // entrance duration
  enterTiltX: 14, // degrees, tipped back at the start
  enterTiltY: -10, // degrees, turned at the start
  enterDepth: 80, // px, how far back it starts
  hoverTilt: 5, // degrees, the most it leans toward the pointer
  hoverSmooth: 0.25, // seconds, damping of the lean
  sheen: 0.18, // strength of the reflections over the screenshot
  depth: 10, // px, slab thickness
}
const BLEED = 40 // px of canvas around the screenshot (matches .pd-shot-stage in styles.css)
const FOV = 30
const RIM = 2 // px of glass edge around the screenshot (stands in for the image's 1px border)
const rad = THREE.MathUtils.degToRad
const easeOut = (t) => 1 - Math.pow(1 - t, 3)

// Critically damped spring toward `target` (Unity's SmoothDamp), the same maths as maath's
// easing.damp (MIT), copied here because importing maath put a shared chunk on every desktop
// first load (PERF.md). Moves obj[key] and returns true while it is still moving.
function damp(obj, key, target, smoothTime, dt) {
  const vel = obj.vel || (obj.vel = {})
  vel[key] ??= 0
  if (Math.abs(obj[key] - target) <= 0.001) {
    obj[key] = target
    return false
  }
  const omega = 2 / Math.max(0.0001, smoothTime)
  const x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = obj[key] - target
  const temp = (vel[key] + omega * change) * dt
  vel[key] = (vel[key] - omega * temp) * decay
  let next = target + (change + temp) * decay
  // No overshoot.
  if (target - obj[key] > 0 === next > target) {
    next = target
    vel[key] = 0
  }
  obj[key] = next
  return true
}

// Debug overlays (r3f-perf frame stats, leva sliders): only with `npm run dev` AND ?debug in the URL.
// Without ?debug neither module is even loaded, so leva can't draw its panel and TUNE keeps its
// defaults. In a production build import.meta.env.DEV is false, so both imports are dropped.
const DEBUG = import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug')
const Perf = import.meta.env.DEV ? lazy(() => import('r3f-perf').then((m) => ({ default: m.Perf }))) : null
const Tuner = import.meta.env.DEV ? lazy(() => import('./ShotTuner.jsx')) : null

// Soft studio panels instead of an HDRI file: drawn once into the environment map, nothing to download.
function Lights() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={2.2} position={[0, 4, -6]} scale={[12, 2.5, 1]} />
      <Lightformer form="rect" intensity={1.2} position={[-6, 0, -2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={0.8} position={[6, -1, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
    </Environment>
  )
}

function Slab({ src, radius, pointer, reduce, onReady }) {
  const group = useRef(null)
  const edge = useRef(null)
  const sheen = useRef(null)
  const { size, invalidate } = useThree()
  const w = size.width - 2 * BLEED
  const h = size.height - 2 * BLEED
  const start = useRef(null)
  const tilt = useMemo(() => ({ x: 0, y: 0 }), [])
  const glass = useMemo(() => new THREE.Color(), [])

  // Camera far enough that 1 world unit = 1 CSS pixel at z = 0, so the settled slab exactly
  // covers the <img> it replaces.
  const camZ = size.height / 2 / Math.tan(rad(FOV / 2))

  useEffect(() => {
    onReady()
    invalidate()
  }, [onReady, invalidate])

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    if (start.current === null) start.current = state.clock.elapsedTime
    const elapsed = (state.clock.elapsedTime - start.current) * 1000
    const p = reduce ? 1 : easeOut(Math.min(1, elapsed / TUNE.enterMs))
    const hover = !reduce && pointer.current.active
    // The edge under the pointer presses away, on both axes (pointer y grows downward; a positive
    // rotation about x brings the top edge forward, about y sends the right edge back).
    const moving = damp(tilt, 'x', hover ? pointer.current.y * TUNE.hoverTilt : 0, TUNE.hoverSmooth, dt)
    const movingY = damp(tilt, 'y', hover ? pointer.current.x * TUNE.hoverTilt : 0, TUNE.hoverSmooth, dt)
    g.rotation.x = rad(TUNE.enterTiltX * (1 - p) + tilt.x)
    g.rotation.y = rad(TUNE.enterTiltY * (1 - p) + tilt.y)
    g.position.z = -TUNE.enterDepth * (1 - p)
    // The edge follows the theme's glass colour (themes can change while the case study is open).
    if (sheen.current) sheen.current.opacity = TUNE.sheen
    if (edge.current) edge.current.color.copy(glass.setRGB(...themeState.colors.glass.map((v) => v / 255)))
    if (p < 1 || moving || movingY) invalidate()
  })

  return (
    <>
      <PerspectiveCamera makeDefault fov={FOV} near={1} far={camZ * 4} position={[0, 0, camZ]} />
      <group ref={group}>
        <RoundedBox
          args={[w + 2 * RIM, h + 2 * RIM, TUNE.depth]}
          radius={Math.min(radius + RIM, TUNE.depth / 2)}
          smoothness={4}
          position-z={-TUNE.depth / 2}
        >
          <meshStandardMaterial ref={edge} metalness={0.6} roughness={0.3} />
        </RoundedBox>
        <Image url={src} scale={[w, h]} radius={radius} toneMapped={false} position-z={0.5} />
        {/* Reflections only: additive, so the dark parts of the environment add nothing and the
          light panels slide across the screenshot as it tilts. */}
        <mesh position-z={1}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial
            ref={sheen}
            color="white"
            metalness={1}
            roughness={0.2}
            transparent
            opacity={TUNE.sheen}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  )
}

export default function ShotStage({ src, radius, hostRef, reduce, onReady, onLost }) {
  // Pointer position over the screenshot, -1..1 on each axis; read every frame, never a React state.
  const pointer = useRef({ x: 0, y: 0, active: false })
  const invalidateRef = useRef(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host || reduce || !window.matchMedia('(hover: hover)').matches) return undefined
    const move = (e) => {
      const r = host.getBoundingClientRect()
      pointer.current = {
        x: ((e.clientX - r.left) / r.width) * 2 - 1,
        y: ((e.clientY - r.top) / r.height) * 2 - 1,
        active: true,
      }
      invalidateRef.current?.()
    }
    const leave = () => {
      pointer.current = { ...pointer.current, active: false }
      invalidateRef.current?.()
    }
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    return () => {
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
    }
  }, [hostRef, reduce])

  return (
    <div className="pd-shot-stage" aria-hidden="true">
      <Canvas
        frameloop="demand"
        // By default the canvas re-measures its page position on every scroll, and each new
        // measurement draws a frame (Firefox ~24 per 720px of scrolling). That position is only
        // for R3F's own pointer events, which this canvas doesn't use; resizes still apply.
        // offsetSize: measure the layout size, not the transformed one. The case-study card opens
        // scaled to 0.985 (pd-in in styles.css); a size read then would stick, too small.
        resize={{ scroll: false, offsetSize: true }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        onCreated={(state) => {
          invalidateRef.current = state.invalidate
          // Taken away by the browser, the canvas would paint white: bring the plain image back.
          state.gl.domElement.addEventListener('webglcontextlost', onLost)
        }}
      >
        <Suspense fallback={null}>
          <Lights />
          <Slab src={src} radius={radius} pointer={pointer} reduce={reduce} onReady={onReady} />
        </Suspense>
        {DEBUG && Perf && (
          <Suspense fallback={null}>
            <Perf position="top-left" minimal />
          </Suspense>
        )}
        {DEBUG && Tuner && (
          <Suspense fallback={null}>
            <Tuner params={TUNE} />
          </Suspense>
        )}
      </Canvas>
    </div>
  )
}
