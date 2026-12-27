import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../hooks.js'

const STEP_MS = 2400
const END_HOLD_MS = 3200
const MAX_STEP_MS = 6000

// A step's side label: a branch outcome, or where a retry (or, with `loopLabel`, a follow-up) goes back to.
const sideLabel = (s) =>
  s.branch || (s.loop && (s.loopLabel ? `Back to ${s.loop} for ${s.loopLabel}` : `Retries from ${s.loop}`))
// How long a step stays up while playing: long enough to read its words, from 2.4 s up to 6 s.
const readMs = (s) => {
  const chars = s.stage.length + s.line.length + (sideLabel(s) || '').length
  return Math.min(MAX_STEP_MS, Math.max(STEP_MS, 800 + chars * 33))
}

// A step's words: its number, stage, line and side label.
function StepText({ n, total, step, label }) {
  return (
    <>
      <span className="demo-count">
        Step {n} of {total}
      </span>
      <strong>{step.stage}.</strong> {step.line}
      {label && (
        <>
          {' '}
          <em className="demo-tag">{label}</em>
        </>
      )}
    </>
  )
}

// A short, looping walk through how a project works, from data.js `demo`:
//   steps: [{ stage, line, branch?, loop?, loopLabel? }]  (stages appear in order; `branch` is a side
//          outcome, `loop` says where a retry goes back to, `loopLabel` names it when it isn't a retry)
//   notes: ['Side facts shown under the pipeline']
// It plays only while on screen and never when the visitor prefers reduced motion.
export default function ProjectDemo({ title, demo }) {
  const reduce = useReducedMotion()
  const { steps, notes = [] } = demo
  const stages = [...new Set(steps.map((s) => s.stage))]
  const [i, setI] = useState(0)
  const [wantsPlay, setPlaying] = useState(true)
  const playing = wantsPlay && !reduce
  const [inView, setInView] = useState(false)
  const root = useRef(null)
  const last = steps.length - 1
  const step = steps[i]
  const now = stages.indexOf(step.stage)
  // The side label is shown in the step line, so it reads with its step wherever the chips wrap,
  // and is announced with it.
  const label = sideLabel(step)

  useEffect(() => {
    const el = root.current
    if (!el || !('IntersectionObserver' in window)) return setInView(true)
    const io = new IntersectionObserver(([en]) => setInView(en.isIntersecting), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!playing || !inView) return
    const hold = i === last ? Math.max(END_HOLD_MS, readMs(steps[i])) : readMs(steps[i])
    const t = setTimeout(() => setI((n) => (n >= last ? 0 : n + 1)), hold)
    return () => clearTimeout(t)
  }, [i, playing, inView, last, steps])

  // Kairo's chat can ask for the walk-through (Experiments.jsx): play it from the start. Under
  // reduced motion it never plays by itself, so it just shows step 1.
  useEffect(() => {
    const onPlay = () => {
      setI(0)
      setPlaying(true)
    }
    window.addEventListener('demo-play', onPlay)
    return () => window.removeEventListener('demo-play', onPlay)
  }, [])

  const go = (n) => {
    setPlaying(false)
    setI(Math.max(0, Math.min(last, n)))
  }

  return (
    <section id="pd-demo" ref={root} className="pd-sec pd-demo" aria-label={`How ${title} works, step by step`}>
      <h2 className="pd-label">How it works</h2>

      <ol className="demo-nodes" aria-hidden="true">
        {stages.map((s, k) => (
          <li key={s} className={k < now ? 'done' : k === now ? 'now' : ''}>
            {s}
          </li>
        ))}
      </ol>
      <div className="demo-track" aria-hidden="true">
        <span style={{ transform: `scaleX(${now / Math.max(1, stages.length - 1)})` }} />
      </div>

      {/* Every step's words are also laid out, invisible, in the same grid cell, so the box is as
          tall as the longest step at this width and the buttons below never move between steps. */}
      <div className="demo-say">
        <p className="demo-line" aria-live={playing ? 'off' : 'polite'}>
          {/* Keyed by step so the side label fades in again each time. */}
          <StepText key={i} n={i + 1} total={steps.length} step={step} label={label} />
        </p>
        {steps.map((s, k) => (
          <p key={s.stage + s.line} className="demo-line demo-sizer" aria-hidden="true">
            <StepText n={k + 1} total={steps.length} step={s} label={sideLabel(s)} />
          </p>
        ))}
      </div>

      <div className="demo-controls">
        <button type="button" className="chip" onClick={() => go(i - 1)} disabled={i === 0}>
          Back
        </button>
        {!reduce && (
          <button
            type="button"
            className="chip"
            onClick={() => {
              if (!playing && i === last) setI(0)
              setPlaying((p) => !p)
            }}
          >
            {playing ? 'Pause' : i === last ? 'Replay' : 'Play'}
          </button>
        )}
        <button type="button" className="chip" onClick={() => go(i + 1)} disabled={i === last}>
          Next
        </button>
      </div>

      {notes.length > 0 && (
        <ul className="demo-notes">
          {notes.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}

      <ol className="sr-only">
        {steps.map((s) => (
          <li key={s.stage + s.line}>
            {s.stage}: {s.line}
          </li>
        ))}
      </ol>
    </section>
  )
}
