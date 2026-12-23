import { describe, expect, it } from 'vitest'
import { BACKOFF_MS, FAST_WINDOWS, createQualityGovernor } from '../src/orb/adaptiveQuality.js'

const SLOW = 40 // average frame gap, ms
const FAST = 16.7
const WINDOW_MS = 1500

// Feeds `n` windows of the same average gap; returns the clock after them.
function run(g, avg, n, now) {
  for (let i = 0; i < n; i++) {
    now += WINDOW_MS
    g.update(avg, now)
  }
  return now
}

describe('adaptive orb resolution', () => {
  it('steps down while frames stay slow, and stops at its floor', () => {
    const g = createQualityGovernor(0.6)
    run(g, SLOW, 10, 0)
    expect(g.quality).toBe(0.6)
  })

  it('takes its own limit for what is slow', () => {
    const orb = createQualityGovernor(0.6)
    const particles = createQualityGovernor(0.6, 24)
    run(orb, 27, 3, 0)
    run(particles, 27, 3, 0)
    expect(orb.quality).toBe(1)
    expect(particles.quality).toBeLessThan(1)
  })

  it('never leaves 1 on a machine that keeps up', () => {
    const g = createQualityGovernor(0.6)
    run(g, FAST, 50, 0)
    expect(g.quality).toBe(1)
  })

  it('steps back up to exactly 1 after a hitch', () => {
    const g = createQualityGovernor(0.6)
    const now = run(g, SLOW, 3, 0) // load hitch
    expect(g.quality).toBeLessThan(1)
    run(g, FAST, FAST_WINDOWS * 6, now)
    expect(g.quality).toBe(1)
  })

  it('does not step up on a single fast window, or on in-between ones', () => {
    const g = createQualityGovernor(0.6)
    let now = run(g, SLOW, 3, 0)
    const low = g.quality
    now = run(g, FAST, FAST_WINDOWS - 1, now)
    expect(g.quality).toBe(low)
    now = run(g, 25, 1, now) // neither slow nor fast: the run of fast windows starts over
    run(g, FAST, FAST_WINDOWS - 1, now)
    expect(g.quality).toBe(low)
  })

  it('waits longer after a step up that backfires, so it does not flicker', () => {
    // a machine that is only slow at full resolution: fast below 1, slow at 1
    const g = createQualityGovernor(0.6)
    let now = 0
    let ups = 0
    let last = g.quality
    const upTimes = []
    for (let i = 0; i < 400; i++) {
      now += WINDOW_MS
      g.update(g.quality >= 1 ? SLOW : FAST, now)
      if (g.quality > last) {
        ups++
        upTimes.push(now)
      }
      last = g.quality
    }
    // 400 windows = 10 minutes. Without the backoff it would try every ~(4 windows x steps) again and
    // again; with it the gap between attempts keeps growing, ending at the 32-window cap.
    const gaps = upTimes.slice(1).map((t, i) => t - upTimes[i])
    expect(gaps.length).toBeGreaterThan(3)
    expect(gaps.at(-1)).toBeGreaterThan(gaps[0])
    expect(ups).toBeLessThan(40)
    expect(BACKOFF_MS).toBeGreaterThan(WINDOW_MS)
  })
})
