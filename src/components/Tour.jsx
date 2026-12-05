import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { acts, currentJob, experiments, profile } from '../data.js'
import { scrollToCard, scrollToFit, scrollToStation, useNarrow } from '../hooks.js'

const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six']
const first = acts[0]

// `line` is what Kairo says (facts from the project READMEs and résumé only); `target` is the
// element it looks at, and decides which side of the screen it parks on. One stop per project
// (its tourLine in data.js), so a new project joins the tour on its own.
// On phones Kairo sits in the tour bar and says its line there; `head` and `fit` say what each
// stop scrolls into view (scrollToFit): the heading under the nav, `fit` ending above the bar.
const STEPS = [
  {
    id: 'top',
    label: 'Origin',
    note: `${profile.name} — ${profile.role}`,
    line: "I'm Kairo. Let me show you Tarun's work. It takes about a minute.",
  },
  ...experiments.map((e, i) => {
    const n = String(i + 1).padStart(2, '0')
    return {
      id: 'experiments',
      target: `#exp-${n}`,
      card: `exp-${n}`, // each project stop scrolls to its own card (two rows on desktop, a stack on phones)
      head: `#exp-${n}`,
      label: e.title,
      note: e.subtitle,
      line: e.tourLine,
    }
  }),
  {
    id: 'acts',
    target: '#acts',
    head: '#acts .section-head',
    fit: '#acts .act',
    label: 'Acts',
    note: 'Career so far',
    line: `${COUNT[acts.length] || acts.length} acts, from ${first.title} to ${currentJob.title} at ${currentJob.org.replace(/ Pvt\. Ltd$/, '')}.`.replace(
      /^./,
      (c) => c.toUpperCase(),
    ),
  },
  {
    id: 'system',
    target: '#system',
    head: '#system .section-head',
    fit: '#system .system-cell',
    label: 'System index',
    note: 'Skills, education, certifications',
    line: 'Skills and tools, listed only where the projects back them up.',
  },
  {
    id: 'contact',
    target: '#contact',
    head: '#contact .kicker',
    fit: '#contact .contact-links',
    label: 'Contact',
    note: 'Resume and how to reach me',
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

  useEffect(() => {
    const { card, head, fit } = STEPS[step]
    if (narrow && head) scrollToFit(head, fit)
    else if (card && !narrow) scrollToCard(card)
    else scrollToStation(STEPS[step].id)
    const { line, target } = STEPS[step]
    window.dispatchEvent(new CustomEvent('kairo-tour', { detail: { line, target } }))
  }, [step])
  useEffect(() => () => window.dispatchEvent(new Event('kairo-tour-end')), [])
  // Room below the page's end, as tall as the bar and its margins, so the last stop can scroll clear
  // of the tour bar on phones (styles.css reads --tour-room). Before the first scroll, hence layout.
  const bar = useRef(null)
  useLayoutEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--tour-room', `${bar.current.offsetHeight + 48}px`)
    root.classList.add('is-touring')
    // Crossing the phone breakpoint (rotating a phone) swaps the bar's layout, but the window's resize
    // event fires before this render, so Kairo parked against the old layout: re-park it now.
    window.dispatchEvent(new Event('kairo-tour-layout'))
    return () => {
      root.classList.remove('is-touring')
      root.style.removeProperty('--tour-room')
    }
  }, [narrow])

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
      {/* The tour's only live region: the step, and Kairo's line (Kairo's bubble is not a live region
          during the tour). On phones the line is shown here, in a box as tall as the longest line, so
          the bar never changes height; on desktop the bubble shows it and it is read from here. */}
      <div className="tour-say" aria-live="polite">
        <p className="tour-text">
          <span className="mono amber">
            {String(step + 1).padStart(2, '0')}/{String(STEPS.length).padStart(2, '0')}
          </span>{' '}
          <strong>{STEPS[step].label}</strong>
          {!narrow && <span className="dim"> — {STEPS[step].note}</span>}
        </p>
        {narrow ? (
          <div className="tour-lines">
            <p className="tour-line">{STEPS[step].line}</p>
            {STEPS.map((s, i) => (
              <p key={i} className="tour-line tour-sizer" aria-hidden="true">
                {s.line}
              </p>
            ))}
          </div>
        ) : (
          <p className="sr-only">{STEPS[step].line}</p>
        )}
      </div>
      {narrow && <span className="tour-kairo" aria-hidden="true" />}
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
