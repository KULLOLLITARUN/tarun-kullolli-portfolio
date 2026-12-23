import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { currentJob, experiments, profile } from '../data.js'
import { scrollToCard, scrollToFit, scrollToStation, useNarrow, useWide } from '../hooks.js'
import { shortCompany } from '../text.js'

// `line` is what Kairo says (facts from the project READMEs and résumé only); `target` is the
// element the clock looks at. One stop per project (its tourLine in data.js), so a new project joins the
// tour on its own. `head` and `fit` say what each stop scrolls into view on phones (scrollToFit): the
// heading under the nav, `fit` ending above the bar. `above` keeps the clock out of the bottom corner.
const STEPS = [
  {
    id: 'top',
    label: 'Start',
    line: "I'm Kairo. Let me show you Tarun's work. It takes about a minute.",
  },
  ...experiments.map((e, i) => {
    const card = `exp-${String(i + 1).padStart(2, '0')}`
    return { id: 'experiments', target: `#${card}`, card, head: `#${card}`, label: e.title, line: e.tourLine }
  }),
  {
    id: 'acts',
    target: '#acts',
    head: '#acts .section-head',
    fit: '#acts .act',
    label: 'Career',
    line: `From a computer science degree to ${currentJob.title} at ${shortCompany(currentJob.org)}.`,
  },
  {
    id: 'system',
    target: '#system',
    head: '#system .section-head',
    fit: '#system .sky-map',
    label: 'Skills',
    line: 'The tools he uses. Most of them are in the projects you just saw.',
  },
  {
    id: 'contact',
    target: '#contact',
    head: '#contact .contact-title',
    fit: '#contact .contact-links',
    above: true, // the rocket is there
    label: 'Contact',
    line: 'That is the tour. Grab the resume or get in touch from here.',
  },
]
// The site calls it the 60-second tour: the stops share 60 s (the last one holds until the visitor
// leaves), at most 9 s each. With 8 stops that is 8.57 s, and a new project shortens every stop.
const STEP_MS = Math.min(9000, Math.floor(60000 / (STEPS.length - 1)))

export default function Tour({ onEnd }) {
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const last = step === STEPS.length - 1
  const narrow = useNarrow()
  const wide = useWide()

  // An effect event, because only a new step scrolls: turning the phone (`narrow`) must not.
  const show = useEffectEvent(({ id, card, head, fit, target, line, above }) => {
    if (narrow && head) scrollToFit(head, fit)
    else if (card && !narrow) scrollToCard(card)
    else scrollToStation(id)
    window.dispatchEvent(new CustomEvent('kairo-tour', { detail: { target, line, above } }))
  })
  useEffect(() => show(STEPS[step]), [step])
  useEffect(() => () => window.dispatchEvent(new Event('kairo-tour-end')), [])
  // Room below the page's end, as tall as the bar and its margins, so the last stop can scroll clear
  // of the tour bar on phones (styles.css reads --tour-room). Before the first scroll, hence layout.
  const bar = useRef(null)
  useLayoutEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--tour-room', `${bar.current.offsetHeight + 48}px`)
    root.classList.add('is-touring')
    // Crossing a breakpoint (rotating a phone) swaps the bar's layout, but the window's resize
    // event fires before this render, so Kairo parked against the old layout: re-park it now.
    window.dispatchEvent(new Event('kairo-tour-layout'))
    return () => {
      root.classList.remove('is-touring')
      root.style.removeProperty('--tour-room')
    }
  }, [narrow, wide])

  useEffect(() => {
    if (paused || last) return
    const t = setTimeout(() => setStep((s) => s + 1), STEP_MS)
    return () => clearTimeout(t)
  }, [step, paused, last])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onEnd()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onEnd])

  return (
    <div ref={bar} className="tour" role="region" aria-label="Auto tour">
      <div className="tour-progress" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span
            key={i}
            className={i < step ? 'done' : i === step ? `now${paused || last ? ' hold' : ''}` : ''}
            style={{ '--dur': `${STEP_MS}ms` }}
          />
        ))}
      </div>
      {/* On phones and tablets Kairo the clock flies into this slot (useTourDock.js). */}
      {!wide && <span className="tour-kairo" aria-hidden="true" />}
      {/* The tour's only live region: the step and Kairo's line. On a computer the line shows in the
          bubble beside Kairo; elsewhere it is here, in a box as tall as the longest one, so the bar never
          changes height. */}
      <div className="tour-say" aria-live="polite">
        <p className="tour-text">
          <strong>{STEPS[step].label}</strong>{' '}
          <span className="tour-count">
            {step + 1} of {STEPS.length}
          </span>
        </p>
        {wide ? (
          <p className="sr-only">{STEPS[step].line}</p>
        ) : (
          <div className="tour-lines">
            <p className="tour-line">{STEPS[step].line}</p>
            {STEPS.map((s, i) => (
              <p key={i} className="tour-line tour-sizer" aria-hidden="true">
                {s.line}
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="tour-actions">
        <button type="button" className="chip" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          Back
        </button>
        {!last && (
          <button type="button" className="chip" onClick={() => setPaused((p) => !p)}>
            {paused ? 'Play' : 'Pause'}
          </button>
        )}
        {last ? (
          <a className="chip chip-primary" href={profile.resume} download="Tarun-Kullolli-Resume.pdf">
            Download resume
          </a>
        ) : (
          <button type="button" className="chip" onClick={() => setStep((s) => s + 1)}>
            Next
          </button>
        )}
        <button type="button" className="chip" onClick={onEnd} aria-label="End tour">
          ✕
        </button>
      </div>
    </div>
  )
}
