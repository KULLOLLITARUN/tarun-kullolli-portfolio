// Shared by the orb's two particle flights: OrbGather.jsx (the name builds it) and OrbToClock.jsx (it
// becomes the clock for the tour).

// The path from (sx, sy) to (ex, ey) at `e` (0…1), swung out sideways by `swing` of its length.
export function curve(sx, sy, ex, ey, e, swing) {
  const nx = -(ey - sy)
  const ny = ex - sx
  return [sx + (ex - sx) * e + nx * swing, sy + (ey - sy) * e + ny * swing]
}

// A short spark: the trail behind a particle is capped at TRAIL px, so fast ones do not turn into needles.
const TRAIL = 9
export function trail(from, to) {
  const dx = from[0] - to[0]
  const dy = from[1] - to[1]
  const l = Math.hypot(dx, dy)
  return l > TRAIL ? [to[0] + (dx / l) * TRAIL, to[1] + (dy / l) * TRAIL] : from
}

// Keeps a full-window canvas at the window's size; call what it returns to stop. `size` is filled in.
export function fillWindow(canvas, ctx, size) {
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    size.w = window.innerWidth
    size.h = window.innerHeight
    canvas.width = Math.round(size.w * dpr)
    canvas.height = Math.round(size.h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  fit()
  window.addEventListener('resize', fit)
  return () => window.removeEventListener('resize', fit)
}

// The orb on screen: its centre and radius. Its canvas is taller than the orb (room to drift), so the
// width is what counts.
export function heroOrb() {
  const o = document.querySelector('.kairo-orb-hero canvas')?.getBoundingClientRect()
  return o && { x: o.left + o.width / 2, y: o.top + o.width / 2, r: o.width * 0.4 }
}
