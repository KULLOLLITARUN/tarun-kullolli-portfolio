import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { filmUnit } from '../src/opening/film.js'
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

describe('the size of the film', () => {
  it('follows the height of the window, and shrinks where the name would not fit', () => {
    const wide = filmUnit(1920, 950)
    expect(wide * 260).toBeCloseTo(259.9, 0)
    expect(filmUnit(1920, 475)).toBeCloseTo(wide / 2)
    expect(filmUnit(1000, 950)).toBeLessThan(wide)
  })
})

it('every theme a laptop can use has a colour for the tunnel', () => {
  for (const t of THEMES.filter((t) => !t.narrowOnly)) expect(t.tunnel, t.id).toHaveLength(3)
})
