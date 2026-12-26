import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { opening } from '../../opening/state.js'
import { streakGeometry } from './geometry.js'
import { fragment, STREAKS, streakVertex } from './shaders.js'
import { MATERIAL, useUniforms } from './useUniforms.js'

const createStreaks = () =>
  Array.from({ length: STREAKS }, (_, i) => ({
    life: 1, // 0…1 across the sky; 1 is over, waiting for the next
    wait: 3 + i * 4 + Math.random() * 4, // seconds
    duration: 1,
    distance: 1,
    start: new THREE.Vector3(),
  }))

export default function ShootingStars() {
  const material = useRef()
  const streaks = useRef(null)
  if (streaks.current === null) streaks.current = createStreaks()
  const geometry = useMemo(() => streakGeometry(), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  const uniforms = useUniforms(() => ({
    uHead: { value: Array.from({ length: STREAKS }, () => new THREE.Vector3()) },
    uDir: { value: Array.from({ length: STREAKS }, () => new THREE.Vector3(1, 0, 0)) },
    uLife: { value: new Array(STREAKS).fill(1) },
  }))

  useFrame(({ gl, viewport }, delta) => {
    if (opening.on) return
    const dt = Math.min(delta, 0.05)
    const u = material.current.uniforms
    u.uPixelRatio.value = gl.getPixelRatio()
    // They fly at z = -3, 13 units from the camera instead of 10.
    const halfW = (viewport.width / 2) * 1.3
    const halfH = (viewport.height / 2) * 1.3
    streaks.current.forEach((s, i) => {
      if (s.life >= 1) {
        s.wait -= dt
        if (s.wait > 0) return
        // From the upper part of the screen, falling diagonally left or right.
        const side = Math.random() < 0.5 ? -1 : 1
        const angle = ((20 + Math.random() * 25) * Math.PI) / 180
        s.start.set((Math.random() * 1.8 - 0.9) * halfW, (0.1 + Math.random() * 0.85) * halfH, -3)
        u.uDir.value[i].set(side * Math.cos(angle), -Math.sin(angle), 0)
        s.distance = 3 + Math.random() * 3
        s.duration = 0.6 + Math.random() * 0.4
        s.wait = 5 + Math.random() * 5
        s.life = 0
      }
      s.life = Math.min(1, s.life + dt / s.duration)
      u.uHead.value[i].copy(s.start).addScaledVector(u.uDir.value[i], s.distance * s.life)
      u.uLife.value[i] = s.life
    })
  })

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={streakVertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        {...MATERIAL}
      />
    </points>
  )
}
