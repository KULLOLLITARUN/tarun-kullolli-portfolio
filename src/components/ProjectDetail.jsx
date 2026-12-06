import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { scrollToId, useReducedMotion } from '../hooks.js'
import { StackFlow, projectLinks } from './Holo.jsx'
import ProjectDemo from './ProjectDemo.jsx'

// The screenshot as a lit 3D slab (ShotStage.jsx): desktop screens with WebGL only, loaded when a
// case study opens. Everywhere else the plain image below is all there is.
const ShotStage = lazy(() => import('./ShotStage.jsx'))
const STAGE_QUERY = '(min-width: 900px)'
const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}
function useStageable() {
  const [ok, setOk] = useState(() => window.matchMedia(STAGE_QUERY).matches && hasWebGL())
  useEffect(() => {
    const mq = window.matchMedia(STAGE_QUERY)
    const on = () => setOk(mq.matches && hasWebGL())
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return ok
}

// One screenshot; the real <img> (alt text, layout) stays in the page and only fades out once the
// 3D slab has drawn over it.
function Shot({ shot: s, stage }) {
  const frame = useRef(null)
  const reduce = useReducedMotion()
  const [lit, setLit] = useState(false)
  const ready = useCallback(() => setLit(true), [])
  // The window can shrink below 900px with the case study open, which removes the slab: show the
  // image again, and wait for a new slab to draw before hiding it if the window grows back.
  if (!stage && lit) setLit(false)
  const shown = stage && lit
  return (
    <figure className={`pd-shot${stage ? ' has-stage' : ''}${shown ? ' is-lit' : ''}`}>
      <div ref={frame} className="pd-shot-frame">
        <img src={s.src} width={s.width} height={s.height} alt={s.alt} loading="lazy" decoding="async" />
        {stage && (
          <Suspense fallback={null}>
            <ShotStage src={s.src} radius={6} hostRef={frame} reduce={reduce} onReady={ready} />
          </Suspense>
        )}
      </div>
      {s.caption && <figcaption>{s.caption}</figcaption>}
    </figure>
  )
}

// The retry path for the Architecture diagram: the walk-through's step with `loop` (data.js), when
// both stages are in the diagram. Nothing is drawn that the data doesn't say.
function retryLoop(e) {
  const step = e.demo?.steps.find((s) => s.loop)
  const stages = e.architecture || []
  return step && stages.includes(step.stage) && stages.includes(step.loop) ? { from: step.stage, to: step.loop } : null
}

function Section({ label, children, className = '', id }) {
  return (
    <section id={id} className={`pd-sec ${className}`}>
      <h4 className="pd-label mono">{label}</h4>
      {children}
    </section>
  )
}

// Scroll up to the hero and put the question to the resume assistant (see Chat.jsx).
function askKairo(question) {
  scrollToId('top')
  window.dispatchEvent(new CustomEvent('ask-kairo', { detail: question }))
}

const Bullets = ({ items }) => (
  <ul className="pd-list">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
)

// Detailed card for one project, shown in place of the project grid.
// Story (what and why) on the left, evidence (metric, architecture, stack) on the right.
// Sections without content in data.js are hidden.
export default function ProjectDetail({ project: e, index, onClose }) {
  const title = useRef(null)
  const n = String(index + 1).padStart(2, '0')
  const links = projectLinks(e)
  const m = e.metric
  const results = e.results?.length ? e.results : [e.result].filter(Boolean)
  const meta = [e.year, e.role].filter(Boolean)
  const stage = useStageable()

  // Bring the card into view and move focus to its title (for keyboard and screen readers).
  useEffect(() => {
    scrollToId('project-detail')
    title.current?.focus({ preventScroll: true })
  }, [index])

  useEffect(() => {
    // Esc belongs to whatever is on top (command menu, theme picker, tour, phone menu), not to the project behind it.
    const onKey = (ev) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented) return
      if (document.querySelector('.palette, .theme-picker, .tour, .nav-sheet')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <article id="project-detail" className="holo pd" aria-labelledby="pd-title">
      <header className="pd-head">
        <p className="holo-top mono">
          <span className="amber">EXP {n}</span> <span aria-hidden="true">//</span> {e.code}
          {meta.map((t) => (
            <span key={t}> · {t}</span>
          ))}
        </p>
        <div className="pd-actions">
          <button type="button" className="pd-close" onClick={onClose} aria-label="Close project">
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <h3 id="pd-title" ref={title} tabIndex={-1}>
          {e.title}
        </h3>
        {e.subtitle && <p className="holo-sub">{e.subtitle}</p>}
      </header>

      {e.shots?.map((s) => (
        <Shot key={s.src} shot={s} stage={stage} />
      ))}

      {e.demo && <ProjectDemo title={e.title} demo={e.demo} />}

      <div className="pd-grid">
        <div className="pd-story">
          <Section label="Overview">
            <p>{e.overview || e.description}</p>
          </Section>
          {e.problem && (
            <Section label="Problem">
              <p>{e.problem}</p>
            </Section>
          )}
          {e.approach?.length > 0 && (
            <Section label="Approach">
              <Bullets items={e.approach} />
            </Section>
          )}
          {results.length > 0 && (
            // Kairo's chat can open a case study at its results (Experiments.jsx).
            <Section label="Results" id="pd-results">
              <Bullets items={results} />
            </Section>
          )}
        </div>

        <aside className="pd-evidence" aria-label="Evidence">
          {m?.value && (
            <div className="holo-metric pd-metric">
              <p>
                <span className="holo-value">{m.value}</span>
                <span className="holo-mlabel mono">{m.label}</span>
              </p>
            </div>
          )}
          <Section label={e.architecture ? 'Architecture' : 'Built with'} className="pd-arch">
            <StackFlow stack={e.architecture || e.stack} seed={index} ordered={!!e.architecture} loop={retryLoop(e)} />
          </Section>
          <Section label="Stack" className="pd-stack">
            <p className="mono">{e.stack.join(' · ')}</p>
          </Section>
        </aside>
      </div>

      <footer className="pd-foot">
        {links.map(([kind, url]) => (
          <a
            key={kind}
            className={`btn${kind === 'live' ? ' pd-live' : ''}`}
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            {kind === 'code' ? 'View code' : 'Live demo'} <span aria-hidden="true">↗</span>
          </a>
        ))}
        <button type="button" className="btn pd-ask" onClick={() => askKairo(`Tell me about ${e.title}`)}>
          Ask Kairo about this <span aria-hidden="true">↑</span>
        </button>
        <span className="pd-hint mono">Esc to close</span>
      </footer>
    </article>
  )
}
