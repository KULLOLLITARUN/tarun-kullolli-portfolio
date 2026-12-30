// The part of the site that shows the facts in an answer, as a link under it ("From Archiva, results").
// Worked out from what the answer names, live or offline: the model is not asked for it, so it cannot
// name a wrong or made-up place.
import { acts, certifications, education, experiments, skills } from '../data.js'
import { projectSlug } from '../projectSlug.js'

// "It isn't on his resume": nothing to link to.
export const SAYS_MISSING = /\b(isn['’]t|aren['’]t|not|doesn['’]t)\b[^.]{0,40}\b(resume|listed|mentioned|say)\b/i

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Names as they are written (so "Express" the framework, not "express"), and whole.
const names = (text, list) => list.some((n) => new RegExp(`(?<![\\w.])${escape(n)}(?![\\w])`).test(text))
// "1,272" and "1272" are the same number.
const numbers = (text) => text.replace(/(\d),(?=\d{3})/g, '$1').match(/\d{2,}/g) || []

// The model writes narrow spaces and long hyphens, and 'Full-Stack' for 'Full Stack'.
const plain = (s) => s.replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[\u2010\u2011]/g, '-')
const unhyphen = (s) => s.replace(/-/g, ' ')

// Each job by its employer ('Quintesys', not the full 'Quintesys Pvt. Ltd') and its title.
const JOBS = acts
  .filter((a) => a.name !== 'Next' && a.name !== 'Foundations')
  .flatMap((a) => [a.org.split(/ Pvt|,/)[0], unhyphen(a.title)])
const SKILLS = [
  ...skills.flatMap((g) => g.items),
  ...education.map((e) => e.school),
  ...certifications.map((c) => c.name),
]
const section = (label, arg) => ({ label, command: { do: 'section', arg } })

export function sourceOf(answer) {
  const text = plain(answer)
  if (SAYS_MISSING.test(text)) return null
  const named = experiments.filter((e) => names(text, [e.title]))
  if (named.length > 1) return section('Work', 'work')
  if (named.length === 1) {
    const [e] = named
    const known = new Set(numbers((e.results || []).join(' ')))
    const results = numbers(text).some((n) => known.has(n))
    return {
      label: results ? `${e.title}, results` : e.title,
      command: { do: results ? 'results' : 'open', arg: projectSlug(e) },
    }
  }
  if (names(unhyphen(text), JOBS)) return section('Career', 'career')
  if (names(text, SKILLS)) return section('Skills', 'skills')
  return null
}
