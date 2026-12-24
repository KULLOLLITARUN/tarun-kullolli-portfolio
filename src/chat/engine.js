// Offline résumé assistant: matches the question to an intent and answers from data.js.
// Used when the live model (/api/chat) is unavailable; it also supplies follow-up chips and links.
import { acts, certifications, currentJob, education, experiments, profile, skills } from '../data.js'
import { isRealLink, projectLinks } from '../links.js'
import { projectSlug } from '../projectSlug.js'
import { GUIDE } from './siteGuide.js'
import { countWord, shortCompany } from '../text.js'

const first = profile.name.split(' ')[0]
const before = acts.filter((a) => a !== currentJob && a.name !== 'Next' && a.name !== 'Foundations').at(-1)
// 'Jul 2025 – Present' → 'July 2025'
const since = new Date(`1 ${currentJob.period.split(' – ')[0]}`).toLocaleDateString('en-US', {
  month: 'long',
  year: 'numeric',
})
const NOW = `He's an AI engineer at ${shortCompany(currentJob.org)}, since ${since}. ${currentJob.chat}`
const allSkills = skills.flatMap((g) => g.items)

// An action is a link (href) or a button that fires a window event the page listens for (event).
const GO = (arg, label) => ({ label, command: { do: 'section', arg } })
const START_TOUR = { label: 'Start the tour', event: 'start-tour' }
const caseStudy = (e) => ({ label: `Open ${e.title} case study`, href: `#project/${projectSlug(e)}` })

const contactActions = [
  { label: 'Email Tarun', href: `mailto:${profile.email}` },
  { label: 'Download resume', href: profile.resume, download: true },
  ...[
    ['LinkedIn', profile.links.linkedin],
    ['GitHub', profile.links.github],
  ]
    .filter(([, url]) => isRealLink(url))
    .map(([label, href]) => ({ label, href, external: true })),
]

// Tech names (lowercase alias → display name). Built from the resume plus common terms.
const KNOWN = new Map()
for (const t of [...allSkills, ...experiments.flatMap((e) => e.stack)]) KNOWN.set(t.toLowerCase(), t)
const ALIASES = {
  js: 'JavaScript',
  node: 'Node.js',
  nodejs: 'Node.js',
  react: 'React',
  reactjs: 'React',
  'react.js': 'React',
  sql: 'MySQL',
  mongo: 'MongoDB',
  html5: 'HTML',
  css3: 'CSS',
  tkinter: 'Tkinter',
  postgres: 'PostgreSQL',
}
for (const [k, v] of Object.entries(ALIASES)) KNOWN.set(k, v)
// Common tech that is NOT on the resume — answered honestly.
const NOT_LISTED = [
  'pytorch',
  'tensorflow',
  'keras',
  'langchain',
  'llamaindex',
  'openai',
  'huggingface',
  'hugging face',
  'scikit',
  'sklearn',
  'pandas',
  'numpy',
  'docker',
  'kubernetes',
  'aws',
  'azure',
  'gcp',
  'java',
  'c++',
  'c#',
  'golang',
  'rust',
  'typescript',
  'next.js',
  'nextjs',
  'fastapi',
  'flask',
  'postgres',
  'postgresql',
  'redis',
  'graphql',
  'spark',
  'tableau',
  'power bi',
  'rag',
  'vector database',
  'opencv',
].filter((t) => !KNOWN.has(t)) // anything a project's stack lists is on the resume after all

function normalize(text) {
  const t = text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
  return ` ${t.replace(/\s+/g, ' ')} `
}
// Whole-word match (simple plurals/tenses allowed), so "his" never matches "hi".
const patterns = new Map()
function hasWord(q, w) {
  if (!patterns.has(w)) {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const suffix = w.length >= 4 ? '(s|es|ed|ing)?' : ''
    patterns.set(w, new RegExp(`\\s${esc}${suffix}(?=\\s)`))
  }
  return patterns.get(w).test(q)
}
const hits = (q, words) => words.reduce((n, w) => n + (hasWord(q, w) ? 1 : 0), 0)
const usedIn = (tech) => experiments.filter((e) => e.stack.some((s) => s.toLowerCase() === tech.toLowerCase()))
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)

function techAnswer(found, missing) {
  const lines = found.map((t) => {
    const projects = usedIn(t).map((e) => e.title)
    const inSkills = allSkills.includes(t)
    const parts = []
    if (inSkills) parts.push('listed in his core skills')
    if (projects.length) parts.push(`used in ${list(projects)}`)
    else if (!inSkills) parts.push('used in his projects')
    let line = `• ${t}: ${parts.join(', ')}`
    if (t === 'Python' && currentJob) line += `, and his day job as an ${currentJob.title} at ${currentJob.org}`
    return `${line}.`
  })
  const head = found.length ? `Yes. ${first} has worked with ${list(found)}:` : ''
  const miss = missing.length
    ? `${list(missing.map((m) => m.replace(/^./, (c) => c.toUpperCase())))} ${missing.length > 1 ? "aren't" : "isn't"} on his resume yet. Ask him directly for the latest.`
    : ''
  return {
    text: [head, ...lines, miss].filter(Boolean).join('\n'),
    actions: missing.length ? contactActions.slice(0, 1) : undefined,
    followUps: ['What projects has he built?', 'Where does he work now?', 'How can I contact him?'],
  }
}

// Everyday words that must not point at a project by themselves ("what impact has he had?").
const COMMON_WORDS = new Set(['impact'])

// Words that point at a project: its full title, the longer words in it, plus its keywords.
const PROJECT_KEYS = experiments.map((e) => {
  const title = e.title.toLowerCase()
  const words = title.split(/\s+/).filter((w) => w.length > 3 && !COMMON_WORDS.has(w))
  return [title, ...words, ...(e.keywords || []).filter((k) => !COMMON_WORDS.has(k))]
})

// The one line of the site guide that a question is about, or a short overview.
const GUIDE_WORDS = [
  ['colours', ['colour', 'color', 'theme', 'dark mode']],
  ['recruiter', ['recruiter mode']],
  ['command', ['command', 'shortcut', 'ctrl']],
  ['kairo', ['kairo', 'mascot', 'clock', 'alarm']],
]
function guideFor(q) {
  const about = GUIDE_WORDS.find(([, words]) => hits(q, words))
  if (about) return GUIDE[about[0]]
  return 'You can open his projects as case studies, see his career and skills, or take the tour, which is about a minute. You can also ask me to open a project, copy his email or change the colours.'
}

const INTENTS = [
  {
    id: 'greet',
    words: ['hi', 'hello', 'hey', 'yo', 'good morning', 'good evening', 'namaste'],
    answer: () => ({
      text: `Hello! I can answer questions about ${first}'s experience, projects, skills and education.`,
      followUps: ['Tell me about Tarun', 'What are his skills?', 'What projects has he built?'],
    }),
  },
  {
    id: 'thanks',
    words: ['thanks', 'thank', 'great', 'cool', 'awesome', 'nice'],
    answer: () => ({
      text: "You're welcome. Email is the quickest way to reach him.",
      actions: contactActions,
    }),
  },
  {
    id: 'about',
    words: ['who', 'about', 'yourself', 'introduce', 'summary', 'background', 'tell me', 'profile', 'overview'],
    answer: () => ({
      text: `${first} is an ${profile.summary.replace('. Builds ', '. He builds ')}`,
      followUps: ['Where does he work now?', 'What projects has he built?', 'What are his skills?'],
    }),
  },
  {
    id: 'experience',
    words: [
      'experience',
      'work',
      'job',
      'company',
      'companies',
      'quintesys',
      'besant',
      'intern',
      'internship',
      'career',
      'role',
      'now',
      'current',
      'currently',
      'employer',
      'employment',
      'years',
    ],
    answer: (q) => ({
      text: hits(q, ['now', 'current', 'currently'])
        ? NOW
        : `${NOW}\nBefore that he was a ${before.title} at ${before.org} (${before.period}).`,
      actions: [GO('career', 'See his career')],
      followUps: ['What projects has he built?', 'What are his skills?', 'How can I contact him?'],
    }),
  },
  {
    id: 'projects',
    words: [
      'project',
      'projects',
      'built',
      'build',
      'portfolio',
      'made',
      'created',
      'developed',
      'work samples',
      'github',
    ],
    answer: () => ({
      text: `He has built ${countWord(experiments.length)} projects on his own: ${list(experiments.map((e) => e.title))}. The code for all of them is on GitHub.`,
      actions: [GO('work', 'See his work')],
      followUps: experiments.slice(0, 3).map((e) => `Tell me about ${e.title}`),
    }),
  },
  {
    id: 'skills',
    words: [
      'skill',
      'skills',
      'stack',
      'tech',
      'technologies',
      'tools',
      'languages',
      'frameworks',
      'know',
      'expertise',
      'strong',
    ],
    answer: () => ({
      text: [...skills.filter((g) => g.items.length).map((g) => `${g.group}: ${g.items.join(', ')}.`)].join('\n'),
      followUps: ['Does he know Django?', 'What about AI / ML?', 'What projects has he built?'],
    }),
  },
  {
    id: 'ai',
    words: [
      'ai',
      'ml',
      'machine learning',
      'llm',
      'genai',
      'artificial',
      'deep learning',
      'model',
      'models',
      'data science',
      'nlp',
    ],
    answer: () => {
      const ai = skills.find((g) => /ai|ml/i.test(g.group))?.items || []
      return {
        text: ai.length
          ? `He works mostly with: ${ai.join(', ')}.`
          : `${first} works as an ${currentJob?.title || profile.role}${currentJob ? ` at ${currentJob.org}` : ''}. His AI projects: ${list(experiments.map((e) => `${e.title} (${e.subtitle})`))}.`,
        actions: undefined,
        followUps: ['What are his skills?', 'Where does he work now?', 'How can I contact him?'],
      }
    },
  },
  {
    id: 'education',
    words: [
      'education',
      'degree',
      'college',
      'university',
      'study',
      'studied',
      'cgpa',
      'gpa',
      'graduate',
      'graduation',
      'engineering',
      'b.e',
      'school',
      'qualification',
    ],
    answer: () => ({
      text: [`${first}'s education:`, ...education.map((e) => `• ${e.school}: ${e.detail} (${e.period}).`)].join('\n'),
      followUps: ['Any certifications?', 'Where does he work now?'],
    }),
  },
  {
    id: 'certs',
    words: ['certification', 'certifications', 'certificate', 'certified', 'course', 'courses', 'bootcamp'],
    answer: () => ({
      text: [`Certifications:`, ...certifications.map((c) => `• ${c.name} (${c.issuer})`)].join('\n'),
      followUps: ['What are his skills?', 'What projects has he built?'],
    }),
  },
  {
    id: 'contact',
    words: ['contact', 'email', 'mail', 'phone', 'call', 'reach', 'linkedin', 'number', 'hire', 'connect', 'interview'],
    answer: () => ({
      text: `You can reach ${first} at ${profile.email} or ${profile.phone}.`,
      actions: contactActions,
    }),
  },
  {
    id: 'location',
    words: ['location', 'located', 'based', 'city', 'where does he live', 'where is he', 'bangalore', 'bengaluru'],
    answer: () => ({
      text: `${first} is based in ${profile.location}. For relocation or remote work, it’s best to ask him directly.`,
      actions: contactActions.slice(0, 1),
      followUps: ['What does he do now?', 'How can I contact him?'],
    }),
  },
  {
    id: 'availability',
    words: [
      'open to work',
      'open',
      'available',
      'availability',
      'looking',
      'join',
      'notice',
      'relocate',
      'relocation',
      'remote',
      'salary',
      'ctc',
      'start',
      'hiring',
      'opportunity',
      'opportunities',
      'free',
    ],
    answer: (q) => {
      const unknown = hits(q, ['notice', 'relocate', 'relocation', 'remote', 'salary', 'ctc'])
      return {
        text:
          `${first} is currently an ${currentJob?.title || profile.role} at ${currentJob?.org || 'his company'}. ` +
          (unknown
            ? `He’s based in ${profile.location}. Notice period, relocation and compensation aren’t on his resume, so it’s best to ask him directly.`
            : 'His resume doesn’t say whether he’s looking for a new role, so it’s best to ask him directly.'),
        actions: contactActions,
      }
    },
  },
  {
    id: 'resume',
    words: ['resume', 'cv', 'pdf', 'download'],
    answer: () => ({ text: `Here's ${first}'s resume as a PDF.`, actions: contactActions.slice(1) }),
  },
  {
    id: 'tour',
    words: [
      'tour',
      'start the tour',
      'take the tour',
      'begin the tour',
      'show me around',
      'walk me through',
      'walkthrough',
      'guided',
      'guide me',
    ],
    answer: () => ({
      text: 'I can walk you through the page: his projects, career, skills and how to reach him. It takes about a minute, and Esc stops it any time.',
      actions: [START_TOUR],
      followUps: ['What projects has he built?', 'What does he do now?'],
    }),
  },
  // Last, so a tie with a question about Tarun goes to Tarun.
  {
    id: 'site',
    words: [
      'site',
      'website',
      'page',
      'section',
      'navigate',
      'feature',
      'do here',
      'use this',
      'how to use',
      'help',
      'guide',
      'recruiter mode',
      'command',
      'shortcut',
      'ctrl',
      'colour',
      'color',
      'theme',
      'dark mode',
      'tour',
      'kairo',
      'mascot',
      'clock',
      'alarm',
    ],
    answer: (q) => ({
      text: guideFor(q),
      actions: [START_TOUR],
      followUps: ['What projects has he built?', 'What does he do now?', 'How can I contact him?'],
    }),
  },
]

// Shared with commands.js, which recognises requests to act on the page the same way.
export { hasWord, hits, normalize, PROJECT_KEYS }

export const GREETING = `Hi, I'm Kairo, ${first}'s resume assistant. Ask me about his experience, projects or skills.`
export const STARTER_CHIPS = [
  'What does he do now?',
  'What can I do here?',
  'What projects has he built?',
  'What are his skills?',
]

export function answer(question) {
  const q = normalize(question)
  if (!q.trim()) return { text: 'Ask me anything about Tarun’s resume.' }

  // 1. A specific project.
  const pIndex = PROJECT_KEYS.findIndex((keys) => hits(q, keys))
  if (pIndex >= 0 && !hits(q, ['projects'])) {
    const e = experiments[pIndex]
    return {
      text: [
        e.tourLine,
        e.problem && `The problem it solves: ${e.problem}`,
        `It's built with ${list(e.stack.slice(0, 3))}.`,
      ]
        .filter(Boolean)
        .join('\n'),
      actions: [
        caseStudy(e),
        ...projectLinks(e).map(([kind, href]) => ({
          label: kind === 'live' ? 'Live demo' : 'View code',
          href,
          external: true,
        })),
      ],
      followUps: experiments
        .filter((x) => x !== e)
        .slice(0, 2)
        .map((x) => `Tell me about ${x.title}`)
        .concat('What are his skills?'),
    }
  }

  // 2. A specific technology.
  const found = [...new Set([...KNOWN.keys()].filter((k) => hasWord(q, k)).map((k) => KNOWN.get(k)))]
  const missing = NOT_LISTED.filter((t) => hasWord(q, t))
  if (found.length || missing.length) return techAnswer(found, missing)

  // 3. Best-scoring intent.
  let best = null
  let bestScore = 0
  for (const intent of INTENTS) {
    const score = hits(q, intent.words)
    if (score > bestScore) {
      best = intent
      bestScore = score
    }
  }
  if (best) return best.answer(q)

  return {
    text: "That's not on his resume, so I don't know. You could ask him by email.",
    followUps: STARTER_CHIPS,
    actions: contactActions.slice(0, 1),
    miss: true, // nothing matched: the mascot's mood reacts to repeated misses
  }
}
