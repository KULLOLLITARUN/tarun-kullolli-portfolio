// Plain-HTML copy of the page's main content, built from data.js, for visitors that do not run
// JavaScript (some search and AI crawlers, link previewers, text browsers). vite.config.js puts it
// inside <div id="root"> in index.html. React's createRoot replaces it on load, and
// `.js .static-content` hides it meanwhile so there is no flash. Nothing here is invented: every
// line comes from data.js, so it can't drift from the site.
import { projectPath } from './seoPages.js'
import { acts, certifications, experiments, profile, siteEducation, skills } from '../src/data.js'
import { isRealLink } from '../src/links.js'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function staticContentHtml() {
  const projects = experiments
    .map(
      (p) =>
        `<li><h3><a href="/${projectPath(p)}">${esc(p.title)}</a></h3><p>${esc(p.subtitle)}. ${esc(p.result)}.</p></li>`,
    )
    .join('')
  const career = acts
    .map(
      (a) =>
        `<li><h3>${esc(a.title)}</h3><p>${esc(a.org)}, ${esc(a.period)}</p>` +
        `<ul>${a.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul></li>`,
    )
    .join('')
  const skillGroups = skills
    .map((g) => `<li><strong>${esc(g.group)}:</strong> ${g.items.map(esc).join(', ')}</li>`)
    .join('')
  const edu = siteEducation.map((e) => `<li>${esc(e.school)}, ${esc(e.detail)}, ${esc(e.period)}</li>`).join('')
  const certs = certifications.map((c) => `<li>${esc(c.name)}, ${esc(c.issuer)}</li>`).join('')
  const links = [
    isRealLink(profile.links.github) && `<a href="${esc(profile.links.github)}">GitHub</a>`,
    isRealLink(profile.links.linkedin) && `<a href="${esc(profile.links.linkedin)}">LinkedIn</a>`,
    `<a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>`,
    `<a href="${esc(profile.resume)}">Resume (PDF)</a>`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    `<main class="static-content">` +
    `<h1>${esc(profile.name)}, ${esc(profile.role)}</h1>` +
    `<p>${esc(profile.tagline)}</p><p>${esc(profile.summary)}</p>` +
    `<p>${esc(profile.location)}</p>` +
    `<h2>Selected work</h2><ul>${projects}</ul>` +
    `<h2>Career</h2><ul>${career}</ul>` +
    `<h2>Skills &amp; tools</h2><ul>${skillGroups}</ul>` +
    `<h2>Education</h2><ul>${edu}</ul>` +
    `<h2>Certifications</h2><ul>${certs}</ul>` +
    `<h2>Contact</h2><p>${links}</p>` +
    `</main>`
  )
}
