import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { approach } from '../../math.js'
import { themeState } from '../../theme.js'
import { orbGeometry, starGeometry } from './geometry.js'
import { orbPalette, paintOrbs, paintStars, starPalette } from './palette.js'
import { fragment, orbFragment, orbVertex, starVertex } from './shaders.js'
import { MATERIAL, useUniforms } from './useUniforms.js'

// The sky: a galaxy band of stars and, behind it, a few large soft lights. It drifts, leans a little
// toward the pointer and scrolls slower than the page. With reduced motion it only scrolls.
export default function StarField({ ndc, wide, reduce }) {
  const group = useRef()
  const starMaterial = useRef()
  const orbMaterial = useRef()
  const stars = useMemo(() => starGeometry(wide), [wide])
  useEffect(() => () => stars.dispose(), [stars])
  const starUniforms = useUniforms(() => ({ uScroll: { value: 0 } }))
  const orbs = useMemo(() => orbGeometry(wide), [wide])
  useEffect(() => () => orbs.dispose(), [orbs])
  const orbUniforms = useUniforms(() => ({ uScroll: { value: 0 } }))
  const painted = useRef(themeState.id)

  useFrame(({ clock, gl, viewport }, delta) => {
    const dt = Math.min(delta, 0.05)
    if (painted.current !== themeState.id) {
      painted.current = themeState.id
      for (const [g, paint, palette] of [
        [stars, paintStars, starPalette],
        [orbs, paintOrbs, orbPalette],
      ]) {
        const attr = g.getAttribute('aColor')
        paint(attr.array, g.userData.pick, palette(themeState.colors))
        attr.needsUpdate = true
      }
    }
    const scroll = (window.scrollY / window.innerHeight) * viewport.height
    for (const [material, speed] of [
      [starMaterial, 0.35],
      [orbMaterial, 0.25],
    ]) {
      const u = material.current.uniforms
      u.uTime.value = reduce ? 0 : clock.elapsedTime
      u.uScroll.value = scroll * speed
      u.uPixelRatio.value = gl.getPixelRatio()
    }
    const { x, y } = (!reduce && ndc.current) || { x: 0, y: 0 }
    const { rotation } = group.current
    rotation.y = approach(rotation.y, x * 0.06, dt, 2)
    rotation.x = approach(rotation.x, -y * 0.04, dt, 2)
  })

  return (
    <group ref={group}>
      <points geometry={stars} frustumCulled={false}>
        <shaderMaterial
          ref={starMaterial}
          vertexShader={starVertex}
          fragmentShader={fragment}
          uniforms={starUniforms}
          {...MATERIAL}
        />
      </points>
      <points geometry={orbs} frustumCulled={false}>
        <shaderMaterial
          ref={orbMaterial}
          vertexShader={orbVertex}
          fragmentShader={orbFragment}
          uniforms={orbUniforms}
          {...MATERIAL}
        />
      </points>
    </group>
  )
}
