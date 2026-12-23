import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import NameField from './particles/NameField.jsx'
import { createQualityGovernor } from '../orb/adaptiveQuality.js'
import ShootingStars from './particles/ShootingStars.jsx'
import StarField from './particles/StarField.jsx'

const Glow = lazy(() => import('./Glow.jsx'))

// The pointer in -1…1, read from the window because the canvas sits underneath the page.
function usePointer() {
  const ndc = useRef(null)
  useEffect(() => {
    const move = (e) => {
      ndc.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: -(e.clientY / window.innerHeight) * 2 + 1 }
    }
    const leave = () => (ndc.current = null)
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    window.addEventListener('blur', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      window.removeEventListener('blur', leave)
    }
  }, [])
  return ndc
}

const MAX_DPR = 1.75
const WINDOW_S = 1.5
const SLOW_MS = 24

// On a machine that cannot keep up, the render resolution goes down a step at a time (never below 1x),
// and back up once frames have been fast for a while, so one slow moment does not leave the dots soft.
function AdaptiveResolution() {
  const setDpr = useThree((s) => s.setDpr)
  const gl = useThree((s) => s.gl)
  const state = useRef({ t: 0, n: 0, now: 0, full: 0, governor: null })
  useFrame((_, delta) => {
    const s = state.current
    const full = Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio)) // changes with the monitor or zoom
    if (s.full !== full) Object.assign(s, { full, governor: createQualityGovernor(1 / full, SLOW_MS) })
    s.now += delta * 1000
    // Longer than that is a stall (tab switch, resume), not a sustained load.
    if (delta <= 0.25) {
      s.t += delta
      s.n++
    }
    if (s.t >= WINDOW_S) {
      s.governor.update((s.t / s.n) * 1000, s.now)
      s.t = 0
      s.n = 0
    }
    // Checked every frame: re-rendering the Canvas sets the resolution back to its own.
    const want = Math.max(1, Math.round(full * s.governor.quality * 100) / 100)
    if (gl.getPixelRatio() !== want) setDpr(want)
  })
  return null
}

// Compiles the shaders before the first frame. Left to that frame, compiling holds the page for more
// than half a second; compileAsync lets the GPU process do it. The timer starts the scene anyway if it
// never finishes.
function Precompile({ onDone }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    let alive = true
    const done = () => alive && onDone()
    const timer = setTimeout(done, 1500)
    try {
      gl.compileAsync(scene, camera).then(done, done)
    } catch {
      done()
    }
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [gl, scene, camera, onDone])
  return null
}

// A browser short of graphics memory can take the canvas away, and it then paints solid white behind the
// page. Hide it at once and tell the hero, which removes the scene: the page keeps its dark background.
function WatchContext({ onLost }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const canvas = gl.domElement
    const lost = () => {
      canvas.style.visibility = 'hidden'
      onLost()
    }
    canvas.addEventListener('webglcontextlost', lost)
    return () => canvas.removeEventListener('webglcontextlost', lost)
  }, [gl, onLost])
  return null
}

// The particle sky behind the page and the name that forms in it (desktop and tablet; Hero.jsx decides).
export default function ParticleScene({ split, resolved, nameAnchor, reduce, wide, onFormed, onSwept, onLost }) {
  const ndc = usePointer()
  const [compiled, setCompiled] = useState(false)
  const [onCompiled] = useState(() => () => setCompiled(true))
  return (
    <Canvas
      camera={{ position: [0, 0, 10], fov: 35 }}
      dpr={[1, MAX_DPR]}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      frameloop={compiled ? 'always' : 'never'}
    >
      <WatchContext onLost={onLost} />
      <AdaptiveResolution />
      <Precompile onDone={onCompiled} />
      <StarField ndc={ndc} wide={wide} reduce={reduce} split={split} />
      {!reduce && <ShootingStars />}
      <NameField
        key={`name-${wide}`}
        split={split}
        resolved={resolved}
        anchor={nameAnchor}
        reduce={reduce}
        ndc={ndc}
        wide={wide}
        onFormed={onFormed}
        onSwept={onSwept}
      />
      {wide && !reduce && (
        <Suspense fallback={null}>
          <Glow />
        </Suspense>
      )}
    </Canvas>
  )
}
