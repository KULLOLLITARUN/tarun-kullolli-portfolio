import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { approach } from '../../math.js'
import { opening } from '../../opening/state.js'
import { themeState } from '../../theme.js'
import { orbGeometry, starGeometry } from './geometry.js'
import { orbPalette, paintOrbs, paintStars, starPalette } from './palette.js'
import { fragment, orbFragment, MAX_CALM, orbVertex, starVertex } from './shaders.js'
import { MATERIAL, useUniforms } from './useUniforms.js'

const TEXT =
  '.hero-left, .section-head, .act-panel, #system .panel, .contact-title, .contact-row, .contact-links, .footer'
const calmUniforms = () => ({
  uScroll: { value: 0 },
  uAspect: { value: 1 },
  uSky: { value: 1 },
  uCalm: { value: Array.from({ length: MAX_CALM }, () => new THREE.Vector4()) },
})

// Where text is on screen now. `k` grows the hero's box from nothing as its text appears.
function measureText(boxes, k) {
  const { innerWidth: w, innerHeight: h } = window
  let n = 0
  for (const el of document.querySelectorAll(TEXT)) {
    if (n === MAX_CALM) break
    const r = el.getBoundingClientRect()
    if (r.bottom < 0 || r.top > h || !r.width) continue
    const size = el.closest('.hero') ? k : 1
    boxes[n++].set((r.left + r.right) / w - 1, 1 - (r.top + r.bottom) / h, (r.width / w) * size, (r.height / h) * size)
  }
  while (n < MAX_CALM) boxes[n++].set(0, 0, 0, 0)
}

// The sky: a galaxy band of stars and, behind it, a few large soft lights. It drifts, leans a little
// toward the pointer, scrolls slower than the page and fades out behind text. With reduced motion it only scrolls.
export default function StarField({ ndc, wide, reduce, split }) {
  const group = useRef()
  const starMaterial = useRef()
  const orbMaterial = useRef()
  const stars = useMemo(() => starGeometry(wide), [wide])
  useEffect(() => () => stars.dispose(), [stars])
  const starUniforms = useUniforms(calmUniforms)
  const orbs = useMemo(() => orbGeometry(wide), [wide])
  useEffect(() => () => orbs.dispose(), [orbs])
  const orbUniforms = useUniforms(calmUniforms)
  const calm = useRef(0)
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
    calm.current = reduce ? 1 : approach(calm.current, split ? 1 : 0, dt, 2)
    const boxes = starMaterial.current.uniforms.uCalm.value
    measureText(boxes, calm.current)
    const scroll = (window.scrollY / window.innerHeight) * viewport.height
    for (const [material, speed] of [
      [starMaterial, 0.35],
      [orbMaterial, 0.25],
    ]) {
      const u = material.current.uniforms
      u.uTime.value = reduce ? 0 : clock.elapsedTime
      u.uSky.value = opening.sky
      u.uScroll.value = scroll * speed
      u.uPixelRatio.value = gl.getPixelRatio()
      u.uAspect.value = viewport.aspect
      u.uCalm.value = boxes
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
