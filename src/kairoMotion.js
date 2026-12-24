import { smoothstep } from './math.js'

// A hop with squash and stretch for Kairo, as a pose for progress k (0 to 1) and height h (px):
// crouch (anticipation), stretch tall in the air, squash on landing, one small rebound.
// Returns the body offset y (negative is up) and the vertical scale sy; k outside 0..1 is at rest.
const bump = (k, from, len) => Math.sin(Math.PI * Math.min(1, Math.max(0, (k - from) / len)))

export function jumpPose(k, h) {
  if (!(k > 0 && k < 1)) return { y: 0, sy: 1 }
  const crouch = bump(k, 0, 0.3)
  const air = bump(k, 0.15, 0.45)
  const land = bump(k, 0.6, 0.2)
  const rebound = bump(k, 0.8, 0.2)
  return {
    y: h * (0.3 * crouch - air + 0.15 * land - 0.05 * rebound),
    sy: 1 - 0.09 * crouch + 0.07 * air - 0.1 * land + 0.03 * rebound,
  }
}

// How far the waving arm is up (0 to 1) for progress k of a wave: up, held while it waves, down again.
// The same forwards and backwards, so a wave can be picked up again on its way down.
export function waveRaise(k) {
  return k > 0 && k < 1 ? smoothstep(0, 0.22, Math.min(k, 1 - k)) : 0
}

// Three taps of the foot for progress k: how far the toe is lifted (0 to 1).
export function footTap(k) {
  return k > 0 && k < 1 ? Math.abs(Math.sin(k * Math.PI * 3)) : 0
}

// One step of a damped spring (angle x in degrees, speed v) that the body's motion kicks, so
// loose parts (bells, knob) lag behind it, overshoot a little and settle. Pure; returns a new state.
export function springStep(s, kick, dt, k, c, limit = 14) {
  const v = s.v + kick
  const v2 = v + (-k * s.x - c * v) * dt
  const x2 = Math.max(-limit, Math.min(limit, s.x + v2 * dt))
  return { x: x2, v: v2 }
}

// The little quiver a clock hand makes when it ticks: a quick decaying swing (degrees) for ms
// since the tick. Settles to exactly 0 after 350ms.
export function tickWobble(ms) {
  if (!(ms >= 0 && ms < 350)) return 0
  return 1.4 * Math.exp(-ms / 70) * Math.sin(ms / 14) * (1 - ms / 350)
}

// Where the small touring Kairo parks (viewport px): `h` is its height (width follows the 320:400
// aspect), `x`/`y` its top-left corner. It sits on `side`, above the tour bar (height `barH`) or, with `beside`, next to
// it with its shoes level with the bar's bottom edge (they end 8% above the drawing's).
export function dockPose(vw, vh, barH, side, beside = false) {
  const h = Math.round(Math.min(150, Math.max(96, vh * 0.18)))
  const margin = 16
  return {
    h,
    x: side === 'left' ? margin : vw - margin - h * 0.8,
    y: Math.max(margin, beside ? vh - margin - h * 0.92 : vh - barH - margin - 12 - h),
  }
}

// Park on the side away from the thing it is pointing at (centre x of that element, if any).
export function dockSide(targetX, vw) {
  return targetX != null && targetX > vw / 2 ? 'left' : 'right'
}
