// The page built for each case study, the sitemap and robots.txt (server/seoPages.js).
import { describe, expect, it } from 'vitest'
import { experiments } from '../src/data.js'
import { SITE } from '../server/site.js'
import { projectMeta, projectPageHtml, projectPath, robotsTxt, sitemapXml } from '../server/seoPages.js'
import { staticContentHtml } from '../server/staticContent.js'
import { structuredDataJson } from '../server/structuredData.js'

// A stand-in for the built index.html with every tag the project pages rewrite.
const home = `<html><head>
<title>Home</title>
<meta
  name="description"
  content="home description"
/>
<link rel="canonical" href="${SITE}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${SITE}" />
<meta property="og:title" content="home" />
<meta
  property="og:description"
  content="home"
/>
<meta name="twitter:title" content="home" />
<meta
  name="twitter:description"
  content="home"
/>
<script type="application/ld+json">{"home":true}</script>
</head><body><div id="root"><main class="static-content">home</main></div></body></html>`

describe('case study pages', () => {
  it.each(experiments.map((e) => [e.title, e]))('%s gets its own title, description and address', (_, p) => {
    const m = projectMeta(p)
    expect(m.title.length).toBeLessThanOrEqual(60)
    expect(m.description.length).toBeLessThanOrEqual(160)
    expect(m.url).toBe(`${SITE}${projectPath(p)}`)
    const html = projectPageHtml(home, p)
    expect(html).toContain(`<title>${m.title.replace(/&/g, '&amp;')}</title>`)
    expect(html).toContain(`<link rel="canonical" href="${m.url}" />`)
    expect(html).toContain(`property="og:url" content="${m.url}"`)
    expect(html).not.toContain('home description')
    expect(html).not.toContain('{"home":true}')
    expect(html).toContain(`<h1>`)
    expect(html).toContain('SoftwareSourceCode')
  })

  it('have different titles, descriptions and addresses', () => {
    for (const key of ['title', 'description', 'url']) {
      const all = experiments.map((p) => projectMeta(p)[key])
      expect(new Set(all).size, key).toBe(all.length)
    }
  })

  it('fails loudly if index.html loses a tag it rewrites', () => {
    expect(() => projectPageHtml(home.replace(/<link rel="canonical"[^>]*>/, ''), experiments[0])).toThrow(/canonical/)
  })
})

describe('sitemap and robots.txt', () => {
  it('list the home page and every case study, all on the site address', () => {
    const xml = sitemapXml()
    expect(xml).toContain(`<loc>${SITE}</loc>`)
    for (const p of experiments) expect(xml).toContain(`<loc>${SITE}${projectPath(p)}</loc>`)
    expect(xml.match(/<loc>/g)).toHaveLength(experiments.length + 1)
    expect(robotsTxt()).toContain(`Sitemap: ${SITE}sitemap.xml`)
  })

  it('the home page links every case study so crawlers can follow them', () => {
    const html = staticContentHtml()
    for (const p of experiments) expect(html).toContain(`href="/${projectPath(p)}"`)
  })

  it('the structured data and the pages share one site address', () => {
    expect(structuredDataJson()).toContain(SITE)
  })
})
