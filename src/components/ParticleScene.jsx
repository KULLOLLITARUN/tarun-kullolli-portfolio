import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import NameField from './particles/NameField.jsx'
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

// On a machine that cannot keep up, lower the render resolution a step at a time (never below 1x)
// until frames are back under about 24 ms. A fast machine never sees it; it only ever steps down.
function AdaptiveResolution() {
  const setDpr = useThree((s) => s.setDpr)
  const gl = useThree((s) => s.gl)
  const acc = useRef({ t: 0, n: 0 })
  useFrame((_, delta) => {
    const a = acc.current
    if (delta > 0.25) return // a stall (tab switch, resume), not a sustained load
    a.t += delta
    a.n++
    if (a.t < 1.5) return
    const avg = a.t / a.n
    a.t = 0
    a.n = 0
    const cur = gl.getPixelRatio()
    if (avg > 0.024 && cur > 1) setDpr(Math.max(1, Math.round((cur - 0.25) * 100) / 100))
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

// The particle sky behind the page and the name that forms in it (desktop and tablet; Hero.jsx decides).
export default function ParticleScene({ split, resolved, nameAnchor, reduce, wide, onFormed, onSwept }) {
  const ndc = usePointer()
  const [compiled, setCompiled] = useState(false)
  const [onCompiled] = useState(() => () => setCompiled(true))
  return (
    <Canvas
      camera={{ position: [0, 0, 10], fov: 35 }}
      dpr={[1, 1.75]}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      frameloop={compiled ? 'always' : 'never'}
    >
      <AdaptiveResolution />
      <Precompile onDone={onCompiled} />
      <StarField ndc={ndc} wide={wide} reduce={reduce} />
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
