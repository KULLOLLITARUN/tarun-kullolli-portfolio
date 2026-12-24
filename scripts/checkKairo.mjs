// npm run check-kairo: asks the live model the questions in kairoChecks.mjs and checks each answer.
// Run it by hand after changing Kairo's instructions (src/chat/prompt.js) or data.js; it uses the Groq
// allowance and takes a few minutes, mostly waiting for Groq's per-minute limit. Only the Groq settings
// are passed on, so nothing goes to the visitors' question log or counts toward their limits.
import { loadEnv } from 'vite'
import { handleChat } from '../server/chatCore.js'
import { problems, QUESTIONS } from './kairoChecks.mjs'

const { GROQ_API_KEY, GROQ_MODEL } = { ...process.env, ...loadEnv('development', process.cwd(), '') }
if (!GROQ_API_KEY) {
  console.error('GROQ_API_KEY is not set (.env).')
  process.exit(1)
}
const TRIES = 5
const LONGEST_WAIT = 90 // seconds; a longer one means the daily allowance is used up

async function ask(question) {
  const body = { messages: [{ role: 'user', content: question }] }
  for (let i = 0; i < TRIES; i++) {
    const res = await handleChat({ body, ip: 'check-kairo', env: { GROQ_API_KEY, GROQ_MODEL } })
    if (res.status === 200) {
      let text = ''
      for await (const piece of res.stream) text += piece
      return text
    }
    const wait = (res.body.retryAfter ?? 20) + 1
    if (res.status !== 429 || wait > LONGEST_WAIT) throw new Error(`Groq: ${JSON.stringify(res.body)}`)
    await new Promise((r) => setTimeout(r, wait * 1000))
  }
  throw new Error('Groq stayed busy')
}

let failed = 0
let unanswered = 0
for (const rule of QUESTIONS) {
  try {
    const reply = await ask(rule.q)
    const found = problems(rule, reply)
    if (found.length) failed++
    console.log(`${found.length ? 'FAIL' : 'ok  '} ${rule.q}\n     ${reply.trim().replace(/\n+/g, '\n     ')}`)
    for (const p of found) console.log(`     ! ${p}`)
  } catch (e) {
    unanswered++
    console.log(`----  ${rule.q}\n     not checked: ${e.message}`)
  }
}
const passed = QUESTIONS.length - failed - unanswered
console.log(`\n${passed} of ${QUESTIONS.length} passed, ${failed} failed, ${unanswered} not checked`)
process.exit(failed || unanswered ? 1 : 0)
