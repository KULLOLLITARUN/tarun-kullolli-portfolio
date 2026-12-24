import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useNarrow, useReducedMotion, useWide } from '../hooks.js'
import ArcReactor from './ArcReactor.jsx'
import { orbController } from '../orb/orbController.js'
import { answer, GREETING, STARTER_CHIPS } from './engine.js'
import { asAction, asksToAct, check, describe, detect, DO_TAG, dropAnnouncement, readTag } from './commands.js'
import ChatMenu from './ChatMenu.jsx'
import { faceState, noteAnswer } from './faceState.js'
import { createLiveGate } from './liveGate.js'
import { menuItems } from './menu.js'
import { sourceOf } from './source.js'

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
  let broke = false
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
    broke = true // keep whatever arrived
  }
  if (!text.trim()) {
    // The model now and then finishes without a word: that one answer is offline, but it is not down.
    if (broke) liveGate.fail()
    return null
  }
  liveGate.ok()
  return text
}

// Follow the conversation down, but stop with the first line of an answer at the top of the box, so a
// long one is read from its beginning. One that is only a little too tall is shown to its end, with its links.
const A_LITTLE = 40 // px
function follow(el) {
  if (el.children.length < 2) return
  const end = el.lastElementChild
  const pad = parseFloat(getComputedStyle(el).paddingTop)
  const done = end.querySelector('.msg-actions') // while it is typed out, its height is not known yet
  const over = end.offsetHeight + 2 * pad - el.clientHeight
  const top =
    end.matches('.msg-bot:not(.typing)') && !(done && over > 0 && over <= A_LITTLE)
      ? el.scrollTop + end.getBoundingClientRect().top - el.getBoundingClientRect().top - pad
      : el.scrollHeight
  if (top > el.scrollTop) el.scrollTop = top
}

// next: questions to ask after this answer (the last one only).
function Message({ m, next, onAsk }) {
  const text = m.shown ?? m.text
  return (
    <li className={`msg msg-${m.from}`}>
      <div className="msg-text">
        {text.split('\n').map((line, i) => (
          <p key={i}>{line}</p>
        ))}
        {(m.source || m.actions) && m.shown === undefined && (
          <div className="msg-links">
            {m.source && (
              <p className="msg-from">
                From{' '}
                <button type="button" onClick={() => run(m.source.command)}>
                  {m.source.label}
                </button>
              </p>
            )}
            {m.actions && (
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
          </div>
        )}
        {m.note && m.shown === undefined && <p className="msg-note">{m.note}</p>}
        {next?.length > 0 && (
          <ul className="msg-next" aria-label="Ask next">
            {next.map((q) => (
              <li key={q}>
                <button type="button" data-cursor="ask" onClick={() => onAsk(q)}>
                  {q}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

// The header's words for what Kairo is doing.
const STATUS = {
  idle: 'Ask about my resume',
  listening: 'Listening',
  thinking: 'Thinking',
  answering: 'Answering',
  offline: 'Offline mode',
}
const LISTEN_MS = 1200 // how long after the last key he still counts as listening

export default function Chat({ visible }) {
  const [messages, setMessages] = useState([{ id: 0, from: 'bot', text: GREETING }])
  const [chips, setChips] = useState(STARTER_CHIPS)
  const [input, setInput] = useState('')
  const [opened, setOpened] = useState(false) // the "/" menu, by its button
  const [active, setActive] = useState(0) // its highlighted row
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false) // the visitor is typing
  const [announce, setAnnounce] = useState('')
  const [wait, setWait] = useState(0) // 0 = quick, 1 = the answer is taking a while
  const [mode, setMode] = useState(null) // 'live' | 'offline' after the first answer
  const [logging, setLogging] = useState(false) // questions are logged (server/questionLog.js)
  const noted = useRef(false) // the offline note is shown once per visit
  const log = useRef(null)
  const form = useRef(null)
  const field = useRef(null)
  const timers = useRef([])
  const listenTimer = useRef(0)
  const reduce = useReducedMotion()
  const wide = useWide()
  const phone = useNarrow()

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

  // On phones the log fades at the bottom while there is more of it below (styles.css).
  useEffect(() => {
    const el = log.current
    const mark = () => el.toggleAttribute('data-more', el.scrollHeight - el.clientHeight - el.scrollTop > 8)
    const ro = new ResizeObserver(mark)
    ro.observe(el)
    for (const m of el.children) ro.observe(m)
    el.addEventListener('scroll', mark, { passive: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', mark)
    }
  }, [messages.length])

  const followed = useRef(0) // where that left the box
  useEffect(() => {
    follow(log.current)
    followed.current = log.current.scrollTop
  }, [messages])
  // A box that gets shorter (a smaller window, zooming in) would cut the answer off at the bottom, so
  // follow again, unless the visitor has scrolled up to read.
  useEffect(() => {
    const el = log.current
    const ro = new ResizeObserver(() => {
      const atEnd = el.scrollTop >= el.scrollHeight - el.clientHeight - 1
      if (!atEnd && Math.abs(el.scrollTop - followed.current) > 1) return
      follow(el)
      followed.current = el.scrollTop
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      clearTimeout(listenTimer.current)
      faceState.thinking = false
      faceState.talking = false
    },
    [],
  )

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))

  // The "/" menu: open by its button, or while the box starts with a slash.
  const menuOpen = !busy && (opened || input.startsWith('/'))
  const items = menuOpen ? menuItems(chips.length ? chips : STARTER_CHIPS, input) : []
  function closeMenu() {
    setOpened(false)
    setActive(0)
    setInput((v) => (v.startsWith('/') ? '' : v))
  }
  function toggleMenu() {
    if (menuOpen) return closeMenu()
    setOpened(true)
    setActive(0)
    // The arrow keys work from the box. On a touch screen that would bring up the keyboard, over the menu.
    if (!window.matchMedia('(pointer: coarse)').matches) field.current.focus()
  }
  function pick(item) {
    if (!item) return
    if (!item.slash) return ask(item.label)
    closeMenu()
    if (item.command) return run(item.command)
    const a = document.createElement('a')
    a.href = item.download
    a.download = 'Tarun-Kullolli-Resume.pdf'
    a.click()
  }
  function onMenuKey(e) {
    if (!menuOpen) return
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (e.key === 'Escape') {
      e.stopPropagation() // it closes the menu only, not the tour or a case study
      closeMenu()
    } else if (e.key === 'Enter') pick(items[active])
    else if (move && items.length) setActive((active + move + items.length) % items.length)
    else return
    e.preventDefault()
  }
  // A click, or the keyboard, anywhere else closes it.
  const leaveMenu = useEffectEvent((e) => !form.current.contains(e.target) && closeMenu())
  useEffect(() => {
    if (!menuOpen) return
    document.addEventListener('pointerdown', leaveMenu)
    document.addEventListener('focusin', leaveMenu)
    return () => {
      document.removeEventListener('pointerdown', leaveMenu)
      document.removeEventListener('focusin', leaveMenu)
    }
  }, [menuOpen])

  async function ask(raw) {
    const q = raw.trim().slice(0, 200)
    if (!q || busy) return
    closeMenu()
    setInput('')
    setBusy(true)
    clearTimeout(listenTimer.current)
    setListening(false) // sent: a quick answer must not end on "Listening"
    setChips([])
    setMessages((ms) => [...ms, { id: nextId++, from: 'user', text: q }])
    faceState.thinking = true
    orbController.contract() // the orbs squeeze, then release into thinking
    window.dispatchEvent(new Event('kairo-asked')) // his bubble goes (useSpeech.js)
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
    // The text to type out right now. The tags and markdown bold are never shown.
    const target = () => {
      if (!live) return offlineText
      const said = streamed.replace(DO_TAG, '').replace(OFF_TOPIC, '').replace(/\*\*/g, '')
      const t = asked ? said : dropAnnouncement(said)
      if (!ended) return t.trimStart().replace(/\*$/, '')
      if (t.trim()) return t.trim()
      if (OFF_TOPIC.test(streamed)) return OFF_TOPIC_REPLY
      const c = asked && tagged()
      return c ? describe(c) : offlineText // a question, and no answer in the reply: use the site's own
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
            const source = command && asked ? null : sourceOf(full)
            setMessages((ms) =>
              ms.map((m) => (m.id === id ? { ...m, text: full, source, actions, note, shown: undefined } : m)),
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
      // a tag to end, so no part of one is ever typed out; then for something to say.
      const s = text.trimStart()
      if ((s.startsWith('[') ? s.includes(']') : s.length >= 12) && target()) startTyping()
    })
    live = result !== null
    if (live) streamed = result
    ended = true
    startTyping()
  }

  // Two questions to go on with, under the latest answer: none that were asked already.
  const nextQuestions = chips.filter((c) => !messages.some((m) => m.from === 'user' && m.text === c)).slice(0, 2)

  const resting = mode === 'offline' ? 'offline' : 'idle'
  const working = messages.at(-1)?.from === 'user' ? 'thinking' : 'answering'
  const status = busy ? working : listening ? 'listening' : resting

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
    <section
      className={`chat${visible ? ' is-visible' : ''}${messages.length > 1 ? ' has-asked' : ''}`}
      aria-label="Resume assistant"
      inert={!visible}
    >
      <div className="chat-light" aria-hidden="true" />
      <header className="chat-head">
        <strong>
          {wide && (
            <span className="chat-reactor">
              <ArcReactor state={status} />
            </span>
          )}
          Kairo
        </strong>
        <span className="dim chat-status" key={status}>
          {STATUS[status]}
        </span>
      </header>

      <ol className="chat-log" ref={log} data-lenis-prevent>
        {messages.map((m, i) => (
          <Message
            key={m.id}
            m={m}
            next={!busy && i > 0 && i === messages.length - 1 ? nextQuestions : undefined}
            onAsk={ask}
          />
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

      {/* Before the first question only: after it, two stand under the latest answer and the rest are in the "/" menu. */}
      {messages.length === 1 && chips.length > 0 && (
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
        ref={form}
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (menuOpen) pick(items[active])
          else ask(input)
        }}
      >
        {menuOpen && <ChatMenu items={items} active={active} onActive={setActive} onPick={pick} />}
        <button
          type="button"
          className="chat-slash"
          data-cursor="ideas"
          aria-label="Suggestions and shortcuts"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? 'chat-menu' : undefined}
          disabled={busy}
          onClick={toggleMenu}
          onKeyDown={(e) => e.key === 'Escape' && onMenuKey(e)}
        >
          /
        </button>
        <label htmlFor="chat-input" className="sr-only">
          Ask about Tarun’s resume
        </label>
        <input
          ref={field}
          id="chat-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? 'chat-menu' : undefined}
          aria-activedescendant={items[active] ? `chat-menu-${active}` : undefined}
          onKeyDown={onMenuKey}
          data-kairo="chat"
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            setOpened(false) // typing a question; a slash keeps it open
            setActive(0)
            setListening(true)
            clearTimeout(listenTimer.current)
            listenTimer.current = setTimeout(() => setListening(false), LISTEN_MS)
            orbController.type() // the heart brightens, a soft ring goes out
          }}
          placeholder={phone ? 'Ask, or press /' : 'Ask, or press / for ideas'}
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
