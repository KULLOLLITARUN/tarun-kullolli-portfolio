import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { globePoint, isLand } from '../src/opening/land.js'
import { THEMES } from '../src/theme.js'

// A stand-in browser: where the visitor arrives, and this visit's storage.
function arrive({ hash = '', scrollY = 0, storage } = {}) {
  const kept = {}
  vi.stubGlobal('window', { location: { hash }, scrollY })
  vi.stubGlobal('sessionStorage', storage ?? { getItem: (k) => kept[k] ?? null, setItem: (k, v) => (kept[k] = v) })
}
const blocked = {
  getItem() {
    throw new Error('blocked')
  },
  setItem() {
    throw new Error('blocked')
  },
}
let state
beforeEach(async () => {
  vi.resetModules() // a page load
  state = await import('../src/opening/state.js')
})
afterEach(() => vi.unstubAllGlobals())

describe('when the opening plays', () => {
  it('is on the first load of a visit, not after a refresh', async () => {
    arrive()
    expect(state.openingDue()).toBe(true)
    state.openingSeen()
    expect(state.openingDue()).toBe(false)
    vi.resetModules()
    const refreshed = await import('../src/opening/state.js')
    expect(refreshed.openingDue()).toBe(false)
  })

  it('is not for someone who arrives partway down the page', () => {
    arrive({ hash: '#contact' })
    expect(state.openingDue()).toBe(false)
    arrive({ scrollY: 900 })
    expect(state.openingDue()).toBe(false)
  })

  it('never plays when the browser cannot remember that it did', () => {
    arrive({ storage: blocked })
    expect(state.openingDue()).toBe(false)
    expect(() => state.openingSeen()).not.toThrow()
  })
})

describe('what the particle scene is told', () => {
  it('waits during the opening and is back to normal after it', () => {
    const before = { ...state.opening }
    state.beginOpening()
    expect(state.opening).toMatchObject({ on: true, ready: false, grow: 0, sky: 0 })
    state.endOpening()
    expect(state.opening).toEqual(before)
  })
})

describe('the globe', () => {
  it('knows land from sea', () => {
    for (const [lon, lat] of [
      [77.6, 13], // Bangalore
      [2.3, 48.8], // Paris
      [-100, 40], // the United States
      [-55, -10], // Brazil
      [25, 0], // central Africa
      [134, -25], // Australia
    ])
      expect(isLand(lon, lat), `${lon}, ${lat}`).toBe(true)
    for (const [lon, lat] of [
      [-30, 0], // the Atlantic
      [-150, 0], // the Pacific
      [75, -30], // the Indian Ocean
    ])
      expect(isLand(lon, lat), `${lon}, ${lat}`).toBe(false)
  })

  it('puts dots on a ball, on land or at sea as asked', () => {
    for (const land of [true, false])
      for (let i = 0; i < 50; i++) {
        const [x, y, z] = globePoint(land)
        expect(Math.hypot(x, y, z)).toBeCloseTo(1)
        const degrees = 180 / Math.PI
        expect(isLand(Math.atan2(x, z) * degrees, Math.asin(y) * degrees)).toBe(land)
      }
  })
})

it('every theme a laptop can use has a colour for the tunnel', () => {
  for (const t of THEMES.filter((t) => !t.narrowOnly)) expect(t.tunnel, t.id).toHaveLength(3)
})
