import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { setCaseStudyOpen } from '../caseStudyOpen.js'
import { hasWebGL } from '../device.js'
import { scrollToId, useMediaQuery, useReducedMotion } from '../hooks.js'
import { projectLinks } from '../links.js'
import { openZoom } from '../zoom.js'
import { StackFlow } from './Holo.jsx'
import ProjectDemo from './ProjectDemo.jsx'
import SafeScene from './SafeScene.jsx'

// The screenshot as a lit 3D slab (ShotStage.jsx): desktop screens with WebGL only, loaded when a
// case study opens. Everywhere else the plain image below is all there is.
const ShotStage = lazy(() => import('./ShotStage.jsx'))

// One screenshot; the real <img> (alt text, layout) stays in the page and only fades out once the
// 3D slab has drawn over it.
function Shot({ shot: s, stage }) {
  const frame = useRef(null)
  const reduce = useReducedMotion()
  const [lit, setLit] = useState(false)
  const ready = useCallback(() => setLit(true), [])
  const lost = useCallback(() => setLit(false), [])
  // The window can shrink below 900px with the case study open, which removes the slab: show the
  // image again, and wait for a new slab to draw before hiding it if the window grows back.
  if (!stage && lit) setLit(false)
  const shown = stage && lit
  const zooming = useRef(false)
  const zoom = async (ev) => {
    if (zooming.current) return // a second tap while the viewer loads
    zooming.current = true
    try {
      await openZoom(s, ev.currentTarget)
    } catch {
      /* the viewer could not be loaded: the image on the page is still there */
    }
    zooming.current = false
  }
  const image = <img src={s.src} width={s.width} height={s.height} alt={s.alt} loading="lazy" decoding="async" />
  return (
    <figure className={`pd-shot${stage ? ' has-stage' : ''}${shown ? ' is-lit' : ''}`}>
      <div ref={frame} className="pd-shot-frame">
        {stage ? (
          image
        ) : (
          <button type="button" className="pd-zoom" onClick={zoom} aria-label={`Zoom in: ${s.alt}`}>
            {image}
            <svg className="pd-zoom-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M8.5 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12.6 12.6 17 17M8.5 6v5M6 8.5h5" />
            </svg>
          </button>
        )}
        {stage && (
          <SafeScene onFail={lost}>
            <Suspense fallback={null}>
              <ShotStage src={s.src} radius={6} hostRef={frame} reduce={reduce} onReady={ready} onLost={lost} />
            </Suspense>
          </SafeScene>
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
  return step && stages.includes(step.stage) && stages.includes(step.loop)
    ? { from: step.stage, to: step.loop, label: step.loopLabel }
    : null
}
// A path that leaves stages out (data.js `skip`), when both ends are in the diagram.
function skipPath(e) {
  const stages = e.architecture || []
  return e.skip && stages.includes(e.skip.from) && stages.includes(e.skip.to) ? e.skip : null
}

function Section({ label, children, className = '', id }) {
  return (
    <section id={id} className={`pd-sec ${className}`}>
      <h2 className="pd-label">{label}</h2>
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
// Story (what, why and how) on the left, evidence (results, architecture, stack) on the right.
// Sections without content in data.js are hidden. `instant`: its card is growing into it (morph.js), so
// it is put in place at once, without its own opening animation.
export default function ProjectDetail({ project: e, index, instant, onClose }) {
  const title = useRef(null)
  const links = projectLinks(e)
  const results = e.results?.length ? e.results : [e.result].filter(Boolean)
  const meta = [e.year, e.role].filter(Boolean).join(', ')
  const stage = useMediaQuery('(min-width: 900px)') && hasWebGL()

  useLayoutEffect(() => {
    setCaseStudyOpen(true)
    return () => setCaseStudyOpen(false)
  }, [])

  // Bring the card into view and move focus to its title (for keyboard and screen readers).
  useEffect(() => {
    scrollToId('project-detail', instant ? 0 : undefined)
    title.current?.focus({ preventScroll: true })
  }, [index, instant])

  useEffect(() => {
    // Esc belongs to whatever is on top (command menu, theme picker, tour, phone menu), not to the project behind it.
    const onKey = (ev) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented) return
      if (document.querySelector('.palette, .theme-picker, .tour, .nav-sheet, .pswp')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <article id="project-detail" className={`holo pd${instant ? ' is-instant' : ''}`} aria-labelledby="pd-title">
      <header className="pd-head">
        <div className="pd-actions">
          <button type="button" className="pd-close" onClick={onClose} aria-label="Close project">
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <h1 id="pd-title" ref={title} tabIndex={-1}>
          {e.title}
        </h1>
        <p className="pd-lead">{e.card}</p>
        <p className="pd-meta">{[e.subtitle, meta].filter(Boolean).join('. ')}</p>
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
        </div>

        <aside className="pd-evidence" aria-label="Evidence">
          {results.length > 0 && (
            // Kairo's chat can open a case study at its results (Experiments.jsx).
            <Section label="Results" id="pd-results">
              <Bullets items={results} />
            </Section>
          )}
          {e.catch && (
            <Section label="The catch">
              <p>{e.catch}</p>
            </Section>
          )}
          <Section label={e.architecture ? 'Architecture' : 'Built with'} className="pd-arch">
            <StackFlow
              stack={e.architecture || e.stack}
              seed={index}
              ordered={!!e.architecture}
              loop={retryLoop(e)}
              skip={skipPath(e)}
            />
          </Section>
          <Section label="Stack" className="pd-stack">
            <p>{e.stack.join(', ')}</p>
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
          Ask Kairo about this
        </button>
        <span className="pd-hint">Esc to close</span>
      </footer>
    </article>
  )
}
