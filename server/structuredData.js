// Structured data for search engines: a schema.org ProfilePage about Tarun (Google's format for a
// person's profile page), built from data.js so it can't drift from the site. vite.config.js puts it
// in index.html as a <script type="application/ld+json"> block. It is data, not code: browsers don't
// run it, and the site's script-src 'self' CSP doesn't apply to it.
import { currentJob, education, profile, skills } from '../src/data.js'
import { isRealLink } from '../src/links.js'

import { SITE } from './site.js'

export { SITE }

const COUNTRY_CODES = { India: 'IN' } // schema.org asks for the two-letter code

export function structuredData() {
  const [city, country] = (profile.location || '').split(',').map((s) => s.trim())
  const person = {
    '@type': 'Person',
    name: profile.name,
    jobTitle: profile.role,
    description: profile.summary,
    url: SITE,
    email: `mailto:${profile.email}`,
    sameAs: Object.values(profile.links).filter(isRealLink),
    ...(city && {
      address: {
        '@type': 'PostalAddress',
        addressLocality: city,
        ...(country && { addressCountry: COUNTRY_CODES[country] ?? country }),
      },
    }),
    ...(currentJob && { worksFor: { '@type': 'Organization', name: currentJob.org } }),
    ...(education[0] && { alumniOf: { '@type': 'CollegeOrUniversity', name: education[0].school } }),
    knowsAbout: skills.flatMap((g) => g.items).slice(0, 12),
  }
  return { '@context': 'https://schema.org', '@type': 'ProfilePage', url: SITE, mainEntity: person }
}

// The JSON for a <script> block: "<" escaped so no text in it can close the block early.
export const structuredDataJson = () => JSON.stringify(structuredData()).replace(/</g, '\\u003c')
