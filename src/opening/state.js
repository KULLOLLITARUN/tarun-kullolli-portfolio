// The opening: "Welcome", a flight through a tunnel of light, and a globe of dots that the particle scene
// then turns into the name. film.js draws it; the particle scene reads this every frame to stay in step.

const RESTING = {
  on: false, // the globe has not let go of its dots yet, so the name waits
  grow: 1, // the globe's size, 0…1
  turn: 0, // how far round it has turned (radians)
  sky: 1, // how much of the starry sky shows, 0…1
}
export const opening = { ...RESTING, ready: false } // ready: the particle scene is drawing

export const GLOBE_SPIN = 0.4 // radians per second

export const beginOpening = () => Object.assign(opening, { on: true, ready: false, grow: 0, turn: 0, sky: 0 })
export const endOpening = () => Object.assign(opening, RESTING)

// Once per visit (a refresh goes straight to the name), and only for someone who arrives at the top.
const KEY = 'tk-opening'
let seen = false

export function openingSeen() {
  seen = true
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* it may play again on a refresh */
  }
}

export function openingDue() {
  if (seen || window.location.hash || window.scrollY > 8) return false
  try {
    return !sessionStorage.getItem(KEY)
  } catch {
    return false
  }
}
