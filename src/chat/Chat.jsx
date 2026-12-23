import { useEffect, useEffectEvent, useRef, useState } from 'react'
import KairoOrb from '../components/KairoOrb.jsx'
import { useReducedMotion, useWide } from '../hooks.js'
import { orbController } from '../orb/orbController.js'
import { answer, GREETING, STARTER_CHIPS } from './engine.js'
import { asAction, asksToAct, check, describe, detect, DO_TAG, readTag } from './commands.js'
import { faceState, noteAnswer } from './faceState.js'
import { createLiveGate } from './liveGate.js'

// The live model starts off-topic replies with this tag (see prompt.js); it is never shown.
const OFF_TOPIC = /^\s*\[off-topic\]\s*/i
// Used if the model sends the tag with nothing after it.
const OFF_TOPIC_REPLY = 'That’s outside what I can help with. Ask me about Tarun’s experience, projects or skills.'
let nextId = 1
// Once the live model fails (out of quota, down), answer offline for a while instead of waiting on it each time.
const liveGate = createLiveGate()
const THINKING = 'Kairo is thinking…'
const STILL_THINKING = 'Still thinking, one moment…'
const OFFLINE_NOTE = 'The live assistant is busy right now, so this answer comes straight from his resume.'
const ACT_DELAY_MS = 500 // Kairo says what it is doing, then the page moves
// Run one of Kairo's page commands (App.jsx, Experiments.jsx and ProjectDemo.jsx listen).
const run = (command) => window.dispatchEvent(new CustomEvent('kairo-do', { detail: command }))

// Live answer from Groq via /api/chat, streamed: onText gets the text so far as it arrives.
// Resolves to the full text, or null if nothing arrived so the offline engine takes over.
async function askLive(history, onText) {
  if (!liveGate.canTry()) return null
  let text = ''
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history }),
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok || !res.body) {
      const info = await res.json().catch(() => null)
      liveGate.fail(info?.retryAfter)
      return null
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      text += value
      onText(text)
    }
  } catch {
    /* keep whatever arrived */
  }
  if (!text.trim()) {
    liveGate.fail()
    return null
  }
  liveGate.ok()
  return text
}

function Message({ m }) {
  const text = m.shown ?? m.text
  return (
    <li className={`msg msg-${m.from}`}>
      <div className="msg-text">
        {text.split('\n').map((line, i) => (
          <p key={i}>{line}</p>
        ))}
        {m.actions && m.shown === undefined && (
          <p className="msg-actions">
            {m.actions.map((a) =>
              a.command ? (
                <button key={a.label} type="button" onClick={() => run(a.command)}>
                  {a.label}
                </button>
              ) : a.event ? (
                <button key={a.label} type="button" onClick={() => window.dispatchEvent(new Event(a.event))}>
                  {a.label}
                </button>
              ) : (
                <a
                  key={a.label}
                  href={a.href}
                  {...(a.download ? { download: 'Tarun-Kullolli-Resume.pdf' } : {})}
                  {...(a.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                >
                  {a.label}
                  {a.external && <span aria-hidden="true"> ↗</span>}
                </a>
              ),
            )}
          </p>
        )}
        {m.note && m.shown === undefined && <p className="msg-note">{m.note}</p>}
      </div>
    </li>
  )
}

export default function Chat({ visible }) {
  const [messages, setMessages] = useState([{ id: 0, from: 'bot', text: GREETING }])
  const [chips, setChips] = useState(STARTER_CHIPS)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [wait, setWait] = useState(0) // 0 = quick, 1 = the answer is taking a while
  const [mode, setMode] = useState(null) // 'live' | 'offline' after the first answer
  const [logging, setLogging] = useState(false) // questions are logged (server/questionLog.js)
  const noted = useRef(false) // the offline note is shown once per visit
  const log = useRef(null)
  const timers = useRef([])
  const reduce = useReducedMotion()
  const wide = useWide()

  // Each time the chat opens, the orbs wake up from a dim point.
  useEffect(() => {
    if (visible) orbController.wake()
  }, [visible])

  // The anonymous-log notice is shown only when the server really logs questions.
  useEffect(() => {
    fetch('/api/chat')
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => setLogging(info?.logging === true))
      .catch(() => {})
  }, [])

  // Follow the conversation down, but stop with the first line of an answer at the top of the box, so a
  // long one is read from its beginning.
  useEffect(() => {
    const el = log.current
    if (messages.length < 2) return
    const answer = messages.at(-1).from === 'bot' ? el.lastElementChild : null
    const pad = parseFloat(getComputedStyle(el).paddingTop)
    const top = answer
      ? el.scrollTop + answer.getBoundingClientRect().top - el.getBoundingClientRect().top - pad
      : el.scrollHeight
    if (top > el.scrollTop) el.scrollTop = top
  }, [messages])

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      faceState.thinking = false
      faceState.talking = false
    },
    [],
  )

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

  async function ask(raw) {
    const q = raw.trim().slice(0, 200)
    if (!q || busy) return
    setInput('')
    setBusy(true)
    setChips([])
    setMessages((ms) => [...ms, { id: nextId++, from: 'user', text: q }])
    faceState.thinking = true
    orbController.contract() // the orbs squeeze, then release into thinking
    setWait(0)
    setAnnounce(THINKING)
    // A slow live model: say so, in the label and to screen readers.
    later(() => {
      if (typing) return
      setWait(1)
      setAnnounce(STILL_THINKING)
    }, 3000)

    // The offline engine always runs: it supplies follow-up chips and action links,
    // and its text is used whenever the live model is unavailable.
    const history = [...messages, { from: 'user', text: q }].map((m) => ({
      role: m.from === 'user' ? 'user' : 'assistant',
      content: m.text,
    }))
    const offline = answer(q)
    // Kairo acts on the page only when the visitor's own words ask it to (commands.js).
    const asked = asksToAct(q)
    const offlineCommand = asked ? check(detect(q)) : null
    const offlineText = offlineCommand ? describe(offlineCommand) : offline.text
    const started = Date.now()
    const id = nextId++
    let streamed = '' // live text received so far
    let live = true // false once the live model has failed: the offline answer is used
    let ended = false
    let typing = false

    // The live model's command tag ([do:…], checked against the list), if it sent one.
    const tagged = () => (live ? check(readTag(streamed).command) : null)
    // The text to type out right now. The command and off-topic tags and markdown bold are never shown.
    const target = () => {
      if (!live) return offlineText
      const t = streamed.replace(DO_TAG, '').replace(OFF_TOPIC, '').replace(/\*\*/g, '')
      if (!ended) return t.trimStart().replace(/\*$/, '')
      const c = tagged()
      return t.trim() || (c ? describe(c) : OFF_TOPIC_REPLY)
    }

    // Type the answer out while the face "speaks", keeping pace with the stream;
    // screen readers get the full text once at the end.
    const startTyping = () => {
      if (typing) return
      typing = true
      later(
        () => {
          faceState.thinking = false
          faceState.talking = true
          orbController.flash() // the first token: one bright flash through the shell
          // Off-topic: the live model's tag when it answered, otherwise the offline engine's miss.
          noteAnswer(live ? OFF_TOPIC.test(streamed) : !!offline.miss)
          setMode(live ? 'live' : 'offline')
          setMessages((ms) => [...ms, { id, from: 'bot', text: '', shown: '' }])
          let i = 0
          let last = ''
          let sentences = 0
          const step = () => {
            const full = target()
            i = reduce ? full.length : Math.min(full.length, i + 3)
            const shown = full.slice(0, i)
            if (shown !== last) {
              last = shown
              const done = (shown.match(/[.!?](\s|$)/g) || []).length
              if (done > sentences) orbController.bump(0.8) // a sentence of the answer landed
              sentences = done
              setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, text: full, shown } : m)))
            }
            if (!ended || i < full.length) return later(step, 16)
            const note = !live && !noted.current ? OFFLINE_NOTE : undefined
            if (note) noted.current = true
            // The command: the live model's tag, else what the offline engine recognised. It runs
            // only if the visitor asked for an action; a tag without that is offered as a button.
            const command = tagged() || offlineCommand
            let actions = offline.actions
            if (command) {
              const button = asAction(command)
              const same = (a) => a.label === button.label
              // Done already: no button for it. Not asked for: offer it, once.
              if (asked) actions = actions?.filter((a) => !same(a))
              else if (!actions?.some(same)) actions = [...(actions || []), button]
              if (!actions?.length) actions = undefined
            }
            setMessages((ms) =>
              ms.map((m) => (m.id === id ? { ...m, text: full, actions, note, shown: undefined } : m)),
            )
            faceState.talking = false
            setBusy(false)
            setChips(offline.followUps || [])
            setAnnounce(full)
            if (command && asked) later(() => run(command), ACT_DELAY_MS)
          }
          step()
        },
        Math.max(0, 600 - (Date.now() - started)),
      )
    }

    const result = await askLive(history, (text) => {
      orbController.bump(Math.min(1, 0.35 + (text.length - streamed.length) / 60)) // a chunk arrived
      streamed = text
      // Wait for enough text to know whether it starts with a tag ([off-topic] or [do:…]), and for
      // a tag to end, so no part of one is ever typed out.
      const s = text.trimStart()
      if (s.startsWith('[') ? s.includes(']') : s.length >= 12) startTyping()
    })
    live = result !== null
    if (live) streamed = result
    ended = true
    startTyping()
  }

  // "Ask Kairo about this project" buttons elsewhere on the page.
  const askFromPage = useEffectEvent((question) => {
    if (busy) setInput(question)
    else ask(question)
  })
  useEffect(() => {
    const onAsk = (e) => askFromPage(e.detail)
    window.addEventListener('ask-kairo', onAsk)
    return () => window.removeEventListener('ask-kairo', onAsk)
  }, [])

  return (
    <section className={`chat${visible ? ' is-visible' : ''}`} aria-label="Resume assistant" inert={!visible}>
      <div className="chat-light" aria-hidden="true" />
      <header className="chat-head">
        <strong>
          {wide && (
            <span className="chat-orb-slot">
              <KairoOrb size={30} density={0.2} ticks={false} paused={!visible} className="chat-orb" />
            </span>
          )}
          Kairo
        </strong>
        <span className="dim">{mode === 'offline' ? 'Offline mode' : 'Ask about my resume'}</span>
      </header>

      <ol className="chat-log" ref={log} data-lenis-prevent>
        {messages.map((m) => (
          <Message key={m.id} m={m} />
        ))}
        {busy && messages.at(-1)?.from === 'user' && (
          <li className="msg msg-bot typing" aria-hidden="true">
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
            <span className="typing-label">{wait ? STILL_THINKING : THINKING}</span>
          </li>
        )}
      </ol>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {chips.length > 0 && (
        <ul className="chat-chips" aria-label="Suggested questions">
          {chips.map((c) => (
            <li key={c}>
              <button type="button" data-cursor="ask" onClick={() => ask(c)} disabled={busy}>
                {c}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault()
          ask(input)
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Ask about Tarun’s resume
        </label>
        <input
          id="chat-input"
          data-kairo="chat"
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            orbController.type() // the heart brightens, a soft ring goes out
          }}
          placeholder="Ask about Tarun’s experience…"
          maxLength={200}
          name="question"
          autoComplete="off"
          aria-describedby={logging ? 'chat-note' : undefined}
        />
        <button type="submit" className="chat-send" disabled={busy || !input.trim()} aria-label="Send question">
          ↑
        </button>
      </form>
      {/* When questions are logged (server/questionLog.js), say so plainly. */}
      {logging && (
        <p id="chat-note" className="chat-note">
          Questions are saved to improve Kairo’s answers, with email addresses, phone numbers and links removed.
        </p>
      )}
    </section>
  )
}
