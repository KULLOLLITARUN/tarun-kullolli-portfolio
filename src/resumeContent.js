// The résumé's content and order, from data.js, shared by the printed page (PrintResume.jsx, which
// public/resume.pdf is made from) and the Word file (scripts/resumeDocx.mjs → public/resume.docx), so
// the two always say the same thing. Laid out for applicant tracking systems (ATS): standard section
// names, dated entries newest first (the top job reads as the current one), job title and company as
// separate fields, and links written out as text, since many parsers keep only the visible text.
import { acts, certifications, education, experiments, profile, skills } from './data.js'
import { isRealLink } from './links.js'

const startOf = (period) => {
  const t = Date.parse(`1 ${period.split(/[–-]/)[0].trim()}`)
  return Number.isNaN(t) ? 0 : t
}
const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

export function resumeContent() {
  return {
    name: profile.name,
    role: profile.role,
    location: profile.location,
    contact: [
      { text: profile.email, href: `mailto:${profile.email}` },
      { text: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
      ...Object.values(profile.links)
        .filter(isRealLink)
        .map((url) => ({ text: bare(url), href: url })),
    ],
    summary: profile.summary,
    skills: skills.filter((g) => g.items.length).map((g) => ({ group: g.group, items: g.items.join(', ') })),
    jobs: acts
      .filter((a) => a.name !== 'Next' && a.name !== 'Foundations')
      .sort((a, b) => startOf(b.period) - startOf(a.period))
      .map((a) => ({ title: a.title, org: a.org, period: a.period, points: a.points })),
    projects: experiments.map((e) => ({
      title: e.title,
      stack: `(${e.stack.join(', ')})`,
      links: [
        ['Live', e.links?.live],
        ['Code', e.links?.code],
      ]
        .filter(([, url]) => isRealLink(url))
        .map(([label, url]) => ({ label, text: bare(url), href: url })),
      points: [e.description, e.result && `${e.result}.`].filter(Boolean),
    })),
    education: education.map((e) => ({
      school: e.school,
      period: e.period,
      detail: e.detail.replace(' · ', ' (') + (e.detail.includes(' · ') ? ')' : ''),
    })),
    certifications: certifications.map((c) => `${c.name} (${c.issuer})`).join(' · '),
  }
}
