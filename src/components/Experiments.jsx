import { useEffect, useRef, useState } from 'react'
import { experiments } from '../data.js'
import { scrollToId, useReducedMotion } from '../hooks.js'
import SectionHead from './SectionHead.jsx'
import ProjectDetail from './ProjectDetail.jsx'
import { projectSlug } from '../projectSlug.js'

const slugs = experiments.map(projectSlug)
const PD_IN_MS = 500 // the case study's opening animation (pd-in in styles.css)
// A project's address is /work/<slug> (the page built for it, server/seoPages.js). Older links use
// #project/<slug>; those still open it and are rewritten to /work/<slug> (see rewriteOldLink).
const workUrl = (i) => `/work/${slugs[i]}${window.location.search}`
// /work/<slug> or #project/<slug> → index of that project, or null.
function projectFromHash() {
  const path = window.location.pathname.match(/^\/work\/([^/]+)\/?$/)
  const m = window.location.hash.match(/^#project\/(.+)$/)
  const hash = path ? decodeURIComponent(path[1]) : m ? decodeURIComponent(m[1]) : null
  const i = experiments.findIndex((e, k) => slugs[k] === hash || e.aliases?.includes(hash))
  return i >= 0 ? i : null
}

export default function Experiments() {
  const reduce = useReducedMotion()
  // Open project (its detailed card replaces the grid), synced with the URL so a project
  // can be linked directly.
  const [open, setOpen] = useState(projectFromHash)
  const pushed = useRef(false)
  const lastOpen = useRef(null)
  const grid = useRef(null)

  // When the detailed card closes, return focus to the card it was opened from.
  useEffect(() => {
    if (open !== null) {
      lastOpen.current = open
      return
    }
    if (lastOpen.current === null) return
    grid.current?.querySelectorAll('.holo-open')[lastOpen.current]?.focus({ preventScroll: true })
    lastOpen.current = null
  }, [open])

  // An old #project/<slug> link opens the project and its address becomes /work/<slug> (no new history entry).
  const rewriteOldLink = (i) => {
    if (i !== null && window.location.hash.startsWith('#project/')) window.history.replaceState(null, '', workUrl(i))
  }
  useEffect(() => {
    rewriteOldLink(open)
    // Only on first load: later changes go through sync() and openProject().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const sync = () => {
      pushed.current = false
      const i = projectFromHash()
      rewriteOldLink(i)
      setOpen(i)
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  const openProject = (i) => {
    window.history.pushState(null, '', workUrl(i))
    pushed.current = true
    setOpen(i)
  }
  // Closing undoes our history entry, so the browser Back button also closes the project.
  const closeProject = () => {
    if (pushed.current) window.history.back()
    else
      window.history.replaceState(
        null,
        '',
        window.location.pathname.startsWith('/work/')
          ? '/' + window.location.search
          : window.location.pathname + window.location.search,
      )
    pushed.current = false
    setOpen(null)
  }

  // Kairo's chat can open a case study, also at its results or its walk-through (src/chat/commands.js).
  // Opened like a click on its card, so Back closes it again.
  const openRef = useRef(openProject)
  useEffect(() => {
    openRef.current = openProject
  })
  useEffect(() => {
    let timer
    const onDo = ({ detail: c }) => {
      const i = slugs.indexOf(c.arg)
      if (!['open', 'results', 'walkthrough'].includes(c.do) || i < 0) return
      clearTimeout(timer)
      const already = projectFromHash() === i
      if (!already) openRef.current(i)
      const part = { results: 'pd-results', walkthrough: 'pd-demo' }[c.do]
      if (!part) return already && scrollToId('project-detail')
      // Once the case study is on the page and its opening animation (a slight zoom, pd-in in
      // styles.css) has ended, so positions are measured unscaled, go on to the part asked for.
      let tries = 0
      const go = () => {
        if (!document.getElementById(part)) {
          if (tries++ < 40) timer = setTimeout(go, 50)
          return
        }
        timer = setTimeout(
          () => {
            scrollToId(part)
            if (c.do === 'walkthrough') window.dispatchEvent(new Event('demo-play'))
          },
          already ? 0 : PD_IN_MS + 50,
        )
      }
      go()
    }
    window.addEventListener('kairo-do', onDo)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('kairo-do', onDo)
    }
  }, [])

  // 3D tilt toward the pointer (mouse only).
  const tilt = (e) => {
    if (reduce || e.pointerType !== 'mouse') return
    const el = e.currentTarget
    const b = el.getBoundingClientRect()
    const px = (e.clientX - b.left) / b.width - 0.5
    const py = (e.clientY - b.top) / b.height - 0.5
    el.style.setProperty('--ry', `${(px * 10).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`)
  }
  const untilt = (e) => {
    const s = e.currentTarget.style
    s.removeProperty('--ry')
    s.removeProperty('--rx')
  }

  return (
    <section id="experiments" className="section" aria-labelledby="experiments-title">
      <SectionHead index="01" kicker="The Experiments" id="experiments-title" title="Selected work">
        Each build is a small system: a problem, an approach, a measurable result.
      </SectionHead>

      {/* While a project is open the grid stays in the page (hidden, inert, absolutely placed
          over the detailed card), so the particle scene still has the card positions. */}
      <ol
        ref={grid}
        className={`holo-grid-list${open !== null ? ' is-hidden' : ''}`}
        inert={open !== null}
        aria-hidden={open !== null || undefined}
      >
        {experiments.map((e, i) => {
          const n = String(i + 1).padStart(2, '0')
          // Compact teaser: the details (diagram, metric, links) live in the detailed card.
          return (
            <li key={n} id={`exp-${n}`} className="holo-card" style={{ '--i': i }}>
              <article className="holo" onPointerMove={tilt} onPointerLeave={untilt} data-cursor-box>
                <span className="holo-glare" aria-hidden="true" />

                <p className="holo-top mono">
                  <span className="amber">EXP {n}</span> <span aria-hidden="true">//</span> {e.code}
                </p>
                <h3>
                  {/* Stretched over the whole card, so clicking anywhere opens the project. */}
                  <button type="button" className="holo-open" onClick={() => openProject(i)} data-cursor="open">
                    {e.title}
                  </button>
                </h3>
                <p className="holo-sub">{e.subtitle}</p>

                {e.result && (
                  <p className="holo-outcome">
                    <span className="holo-dot" aria-hidden="true" />
                    {e.result}
                  </p>
                )}
                <p className="holo-stack mono">
                  <span className="sr-only">Built with </span>
                  {e.stack.slice(0, 3).join(' · ')}
                </p>
                <span className="holo-cta mono" aria-hidden="true">
                  Open case study ↗
                </span>
              </article>
            </li>
          )
        })}
      </ol>

      {open !== null && <ProjectDetail key={open} project={experiments[open]} index={open} onClose={closeProject} />}
    </section>
  )
}
