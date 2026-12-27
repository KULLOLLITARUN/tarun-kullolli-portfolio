// One real page per case study (/work/<slug>), plus the sitemap and robots.txt, all built from data.js
// at build time (vite.config.js, closeBundle). Each page is the normal app shell with its own title,
// description, canonical and share tags, and the project's text as plain HTML for crawlers that skip
// JavaScript. In a browser the app starts with that case study open (src/components/Experiments.jsx).
import { experiments, profile, skills } from '../src/data.js'
import { isRealLink } from '../src/links.js'
import { projectSlug } from '../src/projectSlug.js'
import { SITE } from './site.js'

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const projectPath = (p) => `work/${projectSlug(p)}`
const projectUrl = (p) => `${SITE}${projectPath(p)}`

// The link-preview picture, made by scripts/previews.mjs.
export const previewPath = (p) => `previews/${projectSlug(p)}.jpg`

const languages = skills.find((g) => g.group === 'Languages').items

export function projectMeta(p) {
  // Search results show about 60 characters of a title: the descriptive form when it fits, else a short one.
  const long = `${p.title}: ${p.subtitle}`
  return {
    title: long.length <= 60 ? long : `${p.title} case study | ${profile.name}`,
    description: p.search,
    url: projectUrl(p),
    image: `${SITE}${previewPath(p)}`,
    imageAlt: `${p.title}: ${p.card}`,
  }
}

function projectStaticHtml(p) {
  const list = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
  const links = [
    isRealLink(p.links?.code) && `<a href="${esc(p.links.code)}">Source code</a>`,
    isRealLink(p.links?.live) && `<a href="${esc(p.links.live)}">Live demo</a>`,
    `<a href="/">${esc(profile.name)}, ${esc(profile.role)}</a>`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    `<main class="static-content">` +
    `<h1>${esc(p.title)}: ${esc(p.subtitle)}</h1>` +
    `<p>${esc(p.description)}</p>` +
    (p.problem ? `<h2>The problem</h2><p>${esc(p.problem)}</p>` : '') +
    (p.approach?.length ? `<h2>Approach</h2>${list(p.approach)}` : '') +
    ((p.results || [p.result]).length ? `<h2>Results</h2>${list(p.results || [p.result])}` : '') +
    (p.catch ? `<h2>The catch</h2><p>${esc(p.catch)}</p>` : '') +
    (p.stack?.length ? `<h2>Built with</h2><p>${p.stack.map(esc).join(', ')}</p>` : '') +
    `<p>${links}</p>` +
    `</main>`
  )
}

function projectJsonLd(p) {
  const d = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: p.title,
    description: p.description,
    url: projectUrl(p),
    ...(isRealLink(p.links?.code) && { codeRepository: p.links.code }),
    image: `${SITE}${previewPath(p)}`,
    programmingLanguage: p.stack.filter((s) => languages.includes(s)),
    keywords: p.stack.join(', '),
    author: { '@type': 'Person', name: profile.name, url: SITE },
  }
  return JSON.stringify(d).replace(/</g, '\\u003c')
}

// Replace one <meta> tag (matched by its property/name) with a clean one. Throws if the tag is missing,
// so a change to index.html can't silently leave a project page with the home page's tags.
function setMeta(html, key, value) {
  const re = new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="[^"]*"\\s*/?>`)
  if (!re.test(html)) throw new Error(`index.html has no <meta> for ${key}`)
  const attr = key.startsWith('og:') ? 'property' : 'name'
  return html.replace(re, () => `<meta ${attr}="${key}" content="${esc(value)}" />`)
}

function swap(html, re, replacement, what) {
  if (!re.test(html)) throw new Error(`index.html has no ${what}`)
  return html.replace(re, () => replacement)
}

// The built home page's HTML turned into the page for one project.
export function projectPageHtml(homeHtml, p) {
  const m = projectMeta(p)
  let h = homeHtml
  h = swap(h, /<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`, '<title>')
  h = setMeta(h, 'description', m.description)
  h = swap(
    h,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${m.url}" />`,
    'canonical link',
  )
  for (const k of ['og:title', 'twitter:title']) h = setMeta(h, k, m.title)
  for (const k of ['og:description', 'twitter:description']) h = setMeta(h, k, m.description)
  for (const k of ['og:image', 'twitter:image']) h = setMeta(h, k, m.image)
  h = setMeta(h, 'og:image:alt', m.imageAlt)
  h = setMeta(h, 'og:url', m.url)
  h = setMeta(h, 'og:type', 'article')
  h = swap(
    h,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${projectJsonLd(p)}</script>`,
    'JSON-LD block',
  )
  h = swap(h, /<main class="static-content">[\s\S]*?<\/main>/, projectStaticHtml(p), 'static content block')
  return h
}

export function sitemapXml() {
  const urls = [SITE, ...experiments.map(projectUrl)]
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <changefreq>monthly</changefreq>\n  </url>\n`).join('') +
    `</urlset>\n`
  )
}

export const robotsTxt = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`
