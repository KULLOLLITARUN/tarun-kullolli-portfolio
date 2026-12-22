// Number helpers shared by the animated parts.
export const TAU = Math.PI * 2
export const clamp01 = (v) => Math.min(1, Math.max(0, v))
export const rnd = (a, b) => a + Math.random() * (b - a)

// A random point on the unit sphere.
export const randUnit = () => {
  const y = rnd(-1, 1)
  const a = rnd(0, TAU)
  const r = Math.sqrt(1 - y * y)
  return [r * Math.cos(a), y, r * Math.sin(a)]
}

// Moves `cur` toward `target` at `speed` per second, the same at any frame rate.
export const approach = (cur, target, dt, speed) => cur + (target - cur) * (1 - Math.exp(-dt * speed))

export const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
