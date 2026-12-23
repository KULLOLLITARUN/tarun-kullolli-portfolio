import { afterEach, describe, expect, it, vi } from 'vitest'
import { isRealLink, projectLinks } from '../src/links.js'
import { TAU, approach, clamp01, easeInOutCubic, randUnit, rnd, smoothstep } from '../src/math.js'
import { capital, countWord, shortCompany } from '../src/text.js'

describe('math', () => {
  it('clamp01 keeps a number between 0 and 1', () => {
    expect([-2, 0, 0.4, 1, 7].map(clamp01)).toEqual([0, 0, 0.4, 1, 1])
  })

  it('smoothstep and easeInOutCubic start at 0, pass the middle at 0.5 and end at 1', () => {
    expect([1, 2, 3, 4, 5].map((v) => smoothstep(2, 4, v))).toEqual([0, 0, 0.5, 1, 1])
    expect([0, 0.5, 1].map(easeInOutCubic)).toEqual([0, 0.5, 1])
  })

  it('rnd stays in its range', () => {
    for (let i = 0; i < 200; i++) {
      const v = rnd(-3, 5)
      expect(v).toBeGreaterThanOrEqual(-3)
      expect(v).toBeLessThan(5)
    }
  })

  it('randUnit gives points on the unit sphere, on both halves of it', () => {
    const points = Array.from({ length: 200 }, randUnit)
    points.forEach(([x, y, z]) => expect(Math.hypot(x, y, z)).toBeCloseTo(1, 10))
    expect(points.some(([, y]) => y > 0) && points.some(([, y]) => y < 0)).toBe(true)
    expect(TAU).toBeCloseTo(6.28319, 5)
  })

  it('approach covers the same distance at any frame rate, and never overshoots', () => {
    const run = (fps) => {
      let v = 0
      for (let i = 0; i < fps; i++) v = approach(v, 10, 1 / fps, 4)
      return v
    }
    expect(run(30)).toBeCloseTo(run(144), 8)
    expect(run(30)).toBeLessThan(10)
    expect(approach(0, 10, 100, 4)).toBeCloseTo(10, 8)
  })
})

describe('text', () => {
  it('countWord writes small numbers as words and leaves the rest', () => {
    expect([0, 3, 6, 7, 12].map(countWord)).toEqual(['zero', 'three', 'six', '7', '12'])
  })

  it('capital raises only the first letter', () => {
    expect(capital('four of PBIP')).toBe('Four of PBIP')
  })

  it('shortCompany drops only a trailing "Pvt. Ltd"', () => {
    expect(shortCompany('Quintesys Pvt. Ltd')).toBe('Quintesys')
    expect(shortCompany('Besant Technologies')).toBe('Besant Technologies')
  })
})

describe('links', () => {
  it('a "#" placeholder or a missing link is not real', () => {
    expect(['#', '', undefined, 'https://x.dev'].map(isRealLink)).toEqual([false, false, false, true])
  })

  it('projectLinks lists only the real links, and copes with a project that has none', () => {
    expect(projectLinks({ links: { code: 'https://x.dev', live: '#' } })).toEqual([['code', 'https://x.dev']])
    expect(projectLinks({})).toEqual([])
  })
})

describe('hasWebGL', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })
  // A fresh copy of the module each time, because it remembers its answer.
  const load = async (getContext) => {
    vi.resetModules()
    const createElement = vi.fn(() => ({ getContext }))
    vi.stubGlobal('document', { createElement })
    return { ...(await import('../src/device.js')), createElement }
  }

  it('asks for WebGL 2 once and remembers the answer', async () => {
    const getContext = vi.fn(() => ({}))
    const { hasWebGL, createElement } = await load(getContext)
    expect([hasWebGL(), hasWebGL()]).toEqual([true, true])
    expect(createElement).toHaveBeenCalledTimes(1)
    expect(getContext).toHaveBeenCalledWith('webgl2')
  })

  it('is false when the browser has no WebGL 2, or throws when asked', async () => {
    expect((await load(() => null)).hasWebGL()).toBe(false)
    const throws = await load(() => {
      throw new Error('blocked')
    })
    expect(throws.hasWebGL()).toBe(false)
  })
})
