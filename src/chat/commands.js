// Things Kairo can do on the page when a visitor asks: open a case study (at its results or its
// walk-through), go to a section, start the tour, switch to recruiter mode, copy the email or change
// the colours. A command is { do, arg? }. Only commands on this list ever run (see check()), and only
// when the visitor's own words ask for an action (asksToAct()); otherwise Kairo offers a button.
// The live model names a command with a tag at the start of its reply ([do:open archiva], prompt.js);
// the offline engine recognises the same requests itself (detect()).
import { experiments } from '../data.js'
import { projectSlug } from '../projectSlug.js'
import { THEMES, availableThemes } from '../theme.js'
import { hasWord, hits, normalize, PROJECT_KEYS } from './engine.js'

export const SECTIONS = { work: 'experiments', career: 'acts', skills: 'system', contact: 'contact' }
const SECTION_NAMES = { work: 'his work', career: 'his career', skills: 'his skills', contact: 'Contact' }
const SLUGS = experiments.map(projectSlug)
const hasDemo = (slug) => !!experiments[SLUGS.indexOf(slug)]?.demo
const titleOf = (slug) => experiments[SLUGS.indexOf(slug)]?.title

// The tag the live model may start its reply with, e.g. "[do:results aegisscan]".
export const DO_TAG = /^\s*\[do:([a-z]+)(?:\s+([a-z0-9-]+))?\]\s*/i

// The tag at the start of a reply → { command, text without the tag }. command is null when there
// is no tag; an unknown or malformed one is dropped by check().
export function readTag(text) {
  const m = text.match(DO_TAG)
  if (!m) return { command: null, text }
  return { command: { do: m[1].toLowerCase(), arg: m[2]?.toLowerCase() }, text: text.slice(m[0].length) }
}

// The live model sometimes answers a question ("Tell me about Archiva") as if it were a request: "Opening
// Archiva case study." Nothing opens then, so that sentence goes; '' while it is still arriving, or when
// it was the whole reply.
const SAYS_IT_ACTS =
  /^\s*(opening|taking you|starting the tour|switching to|copying|playing how)\b[^.!?\n]*([.!?]+\s*|\n\s*|$)/i
export const dropAnnouncement = (text) => text.replace(SAYS_IT_ACTS, '')

// A command from the list, or null. A walk-through request for a project without one opens it.
export function check(command) {
  if (!command) return null
  const { do: d, arg } = command
  if (d === 'open' || d === 'results' || d === 'walkthrough') {
    if (!SLUGS.includes(arg)) return null
    return d === 'walkthrough' && !hasDemo(arg) ? { do: 'open', arg } : { do: d, arg }
  }
  if (d === 'section') return SECTIONS[arg] ? { do: d, arg } : null
  if (d === 'theme') {
    const t = availableThemes().find((x) => x.id === arg || x.name.toLowerCase() === arg)
    return t ? { do: d, arg: t.id } : null
  }
  if (d === 'tour' || d === 'recruiter' || d === 'email') return { do: d }
  return null
}

// Words that ask the site to do something ("open Archiva", "take me to contact"), as opposed to
// asking about something ("tell me about Archiva"). Kairo acts only when one of these is there.
const ACT_WORDS = [
  'open',
  'show',
  'take me',
  'go to',
  'bring up',
  'jump to',
  'scroll to',
  'navigate to',
  'start',
  'play',
  'run',
  'switch',
  'turn on',
  'copy',
  'change',
  'set',
  'launch',
  'let me see',
  'can i see',
]
// "Is he open to work / open for roles?" is a question about him, not a request to open anything.
const clean = (question) => normalize(question).replace(/ open (to|for) /g, ' ')
export const asksToAct = (question) => hits(clean(question), ACT_WORDS) > 0

// What the visitor asks for, recognised without the live model (null if nothing on the list).
export function detect(question) {
  const q = clean(question)
  if (hasWord(q, 'tour')) return { do: 'tour' }
  if (hasWord(q, 'copy') && (hasWord(q, 'email') || hasWord(q, 'mail'))) return { do: 'email' }
  if (hasWord(q, 'recruiter')) return { do: 'recruiter' }
  if (hits(q, ['colour', 'color', 'colours', 'colors', 'theme'])) {
    const t = THEMES.find((x) => hasWord(q, x.name.toLowerCase()))
    if (t) return check({ do: 'theme', arg: t.id })
  }
  const p = PROJECT_KEYS.findIndex((keys) => hits(q, keys))
  if (p >= 0) {
    const arg = SLUGS[p]
    if (hits(q, ['result', 'results', 'metric', 'metrics', 'numbers', 'outcome', 'achieve', 'achieved']))
      return { do: 'results', arg }
    // "how it works", "play how Archiva works", "the walkthrough", "its pipeline"…
    const howItWorks = / how( does)?( [a-z0-9-]+){1,3} works? /.test(q) || hasWord(q, 'play')
    if (howItWorks || hits(q, ['walkthrough', 'walk-through', 'pipeline', 'demo', 'steps']))
      return check({ do: 'walkthrough', arg })
    return { do: 'open', arg }
  }
  if (hits(q, ['work', 'projects', 'case studies'])) return { do: 'section', arg: 'work' }
  if (hits(q, ['journey', 'experience', 'timeline', 'career'])) return { do: 'section', arg: 'career' }
  if (hits(q, ['skills', 'tools', 'tech stack'])) return { do: 'section', arg: 'skills' }
  if (hits(q, ['contact', 'get in touch', 'reach him'])) return { do: 'section', arg: 'contact' }
  return null
}

// What Kairo says it is doing.
export function describe(c) {
  switch (c.do) {
    case 'open':
      return `Opening the ${titleOf(c.arg)} case study.`
    case 'results':
      return `Opening ${titleOf(c.arg)} at its results.`
    case 'walkthrough':
      return `Opening ${titleOf(c.arg)} and playing how it works.`
    case 'section':
      return `Taking you to ${SECTION_NAMES[c.arg]}.`
    case 'tour':
      return 'Starting the tour. Esc stops it any time.'
    case 'recruiter':
      return 'Switching to recruiter mode: his resume on one plain page.'
    case 'email':
      return 'Copying his email address.'
    case 'theme':
      return `Switching to ${THEMES.find((t) => t.id === c.arg)?.name} colours.`
    default:
      return ''
  }
}

// The live model's command as a button, for when the visitor didn't ask Kairo to act.
function buttonLabel(c) {
  switch (c.do) {
    case 'open':
      return `Open ${titleOf(c.arg)} case study`
    case 'results':
      return `See ${titleOf(c.arg)} results`
    case 'walkthrough':
      return `Play how ${titleOf(c.arg)} works`
    case 'section':
      return `Go to ${SECTION_NAMES[c.arg]}`
    case 'tour':
      return 'Start the tour'
    case 'recruiter':
      return 'Switch to recruiter mode'
    case 'email':
      return 'Copy email address'
    default:
      return `Switch to ${THEMES.find((t) => t.id === c.arg)?.name} colours`
  }
}
export const asAction = (c) => ({ label: buttonLabel(c), command: c })
