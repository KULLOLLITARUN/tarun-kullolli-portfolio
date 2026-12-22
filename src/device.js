let webgl

// Whether the 3D parts can run (three.js needs WebGL 2). Asked once: each test opens a context, and
// browsers start dropping the oldest ones after about 16.
export function hasWebGL() {
  if (webgl === undefined) {
    try {
      webgl = !!document.createElement('canvas').getContext('webgl2')
    } catch {
      webgl = false
    }
  }
  return webgl
}
