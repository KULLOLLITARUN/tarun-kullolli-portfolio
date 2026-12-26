// The schema.org ProfilePage that vite.config.js puts in index.html (server/structuredData.js).
import { describe, expect, it } from 'vitest'
import { SITE, structuredData, structuredDataJson } from '../server/structuredData.js'
import { profile } from '../src/data.js'

describe('structured data for search engines', () => {
  const d = structuredData()
  const p = d.mainEntity

  it('is a ProfilePage about a Person, with the fields Google reads', () => {
    expect(d['@context']).toBe('https://schema.org')
    expect(d['@type']).toBe('ProfilePage')
    expect(p['@type']).toBe('Person')
    expect(p.name).toBe(profile.name)
    expect(p.jobTitle).toBe(profile.role)
    expect(p.url).toBe(SITE)
  })

  it('links his real profiles and has his city', () => {
    expect(p.sameAs).toEqual(Object.values(profile.links).filter((u) => u && u !== '#'))
    expect(p.address.addressLocality).toBe(profile.location.split(',')[0].trim())
    expect(p.address.addressCountry).toBe('IN')
  })

  it('leaves the phone number out', () => {
    expect(JSON.stringify(d)).not.toContain(profile.phone)
  })

  it('is valid JSON that cannot close its script block early', () => {
    const json = structuredDataJson()
    expect(json).not.toMatch(/<\//)
    expect(JSON.parse(json)).toEqual(d)
  })
})
