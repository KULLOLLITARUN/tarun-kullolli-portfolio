// Lines and arcs of light, drawn by the graphics card in one go: the tunnel has thousands a frame, too
// many for a 2D canvas. Positions are the film's own (film.js), measured from the middle of the globe.

const VERTEX = `
attribute vec2 aAt;
attribute vec4 aColour;
uniform vec2 uScale;
varying vec4 vColour;
void main() {
  vColour = aColour;
  gl_Position = vec4(aAt * uScale + vec2(0.0, 0.1), 0.0, 1.0); // the globe's middle is 45% down the screen
}`
const FRAGMENT = `
precision mediump float;
varying vec4 vColour;
void main() {
  gl_FragColor = vec4(vColour.rgb * vColour.a, vColour.a);
}`

const PER_POINT = 6 // x, y, r, g, b, alpha
const PER_QUAD = PER_POINT * 6
const MAX_QUADS = 40000

// Null when the browser gives no WebGL.
export function createInk() {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { antialias: true })
  if (!gl) return null

  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  for (const [name, size, offset] of [
    ['aAt', 2, 0],
    ['aColour', 4, 2],
  ]) {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, PER_POINT * 4, offset * 4)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)

  const data = new Float32Array(MAX_QUADS * PER_QUAD)
  let n = 0
  const point = (x, y, c, alpha) => {
    data[n++] = x
    data[n++] = y
    data[n++] = c[0] / 255
    data[n++] = c[1] / 255
    data[n++] = c[2] / 255
    data[n++] = alpha
  }
  // Corners in order round the shape; the first two have alpha `a`, the last two `b`.
  const quad = (x0, y0, x1, y1, x2, y2, x3, y3, c, a, b) => {
    if (n + PER_QUAD > data.length) return
    point(x0, y0, c, a)
    point(x1, y1, c, a)
    point(x2, y2, c, b)
    point(x0, y0, c, a)
    point(x2, y2, c, b)
    point(x3, y3, c, b)
  }

  return {
    // The size in canvas pixels, and how many of them one unit is.
    fit(w, h, unit) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
      gl.uniform2f(gl.getUniformLocation(program, 'uScale'), (2 * unit) / w, (-2 * unit) / h)
    },
    begin() {
      n = 0
    },
    line(x0, y0, x1, y1, width, colour, from, to) {
      const k = width / 2 / Math.max(width, Math.hypot(x1 - x0, y1 - y0))
      const nx = (y0 - y1) * k
      const ny = (x1 - x0) * k
      quad(x0 + nx, y0 + ny, x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny, colour, from, to)
    },
    // Part of a ring between two radii; `inner` and `outer` are the alpha at each.
    arc(r0, r1, from, to, colour, inner, outer = inner) {
      const steps = Math.max(3, Math.ceil(((to - from) * Math.sqrt(r1)) / 1.5))
      let c0 = Math.cos(from)
      let s0 = Math.sin(from)
      for (let i = 1; i <= steps; i++) {
        const a = from + ((to - from) * i) / steps
        const c1 = Math.cos(a)
        const s1 = Math.sin(a)
        quad(c0 * r0, s0 * r0, c1 * r0, s1 * r0, c1 * r1, s1 * r1, c0 * r1, s0 * r1, colour, inner, outer)
        c0 = c1
        s0 = s1
      }
    },
    // Draws what was added since begin() and returns the canvas it is on.
    end() {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW)
      gl.drawArrays(gl.TRIANGLES, 0, n / PER_POINT)
      return canvas
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
