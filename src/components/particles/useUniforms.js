import { useState } from 'react'
import * as THREE from 'three'

// What every particle material needs, plus its own. Made once: the frame loop writes into them.
export function useUniforms(own) {
  const [uniforms] = useState(() => ({
    uTime: { value: 0 },
    uSize: { value: 26 },
    uPixelRatio: { value: 1 },
    uAccent: { value: new THREE.Color('#f5b544') },
    ...own(),
  }))
  return uniforms
}

export const MATERIAL = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
