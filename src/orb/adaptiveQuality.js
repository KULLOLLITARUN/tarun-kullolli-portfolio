// Adaptive resolution, for the hero orb and the particle scene (ParticleScene.jsx). Every 1.5 s window
// of frames each reports the average gap
// between frames (ms); the governor steps the canvas resolution down when frames stay slow and back
// up once they have run fast for a while, so a hitch (the page loading, a tab switch) does not cost
// resolution for the whole visit. If stepping up backfires (slow again within BACKOFF_MS), the next
// try waits twice as long. It never goes below `min`, and a machine that keeps up never leaves 1.

const SLOW_MS = 30 // an average gap above this is a slow window
const FAST_MS = 20 // below this is a fast one (about 50 fps or better)
const STEP = 0.15
export const BACKOFF_MS = 30000
export const FAST_WINDOWS = 4 // fast windows in a row before the first step up
const MAX_FAST_WINDOWS = 32

// `slow` is the average gap (ms) that counts as slow.
export function createQualityGovernor(min, slow = SLOW_MS) {
  const g = {
    quality: 1,
    fastWins: 0, // fast windows in a row
    needFast: FAST_WINDOWS,
    upAt: -Infinity, // when it last stepped up (ms)
    /** One finished window: its average frame gap and the time it ended. Returns the quality to use. */
    update(avg, now) {
      if (avg > slow) {
        g.fastWins = 0
        if (g.quality > min) {
          g.quality = Math.max(min, g.quality - STEP)
          if (now - g.upAt < BACKOFF_MS) g.needFast = Math.min(g.needFast * 2, MAX_FAST_WINDOWS)
        }
      } else if (avg < FAST_MS && g.quality < 1) {
        if (++g.fastWins >= g.needFast) {
          g.quality = g.quality > 1 - STEP + 0.01 ? 1 : g.quality + STEP
          g.fastWins = 0
          g.upAt = now
        }
      } else g.fastWins = 0
      return g.quality
    },
  }
  return g
}
