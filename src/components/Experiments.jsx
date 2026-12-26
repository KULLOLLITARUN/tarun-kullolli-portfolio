import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { experiments } from '../data.js'
import { jumpTo, scrollToId, useReducedMotion } from '../hooks.js'
import { canMorph, morph } from '../morph.js'
import SectionHead from './SectionHead.jsx'
import ProjectDetail from './ProjectDetail.jsx'
import { projectSlug } from '../projectSlug.js'
import { capital, countWord } from '../text.js'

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

// A click meant for a new tab or window, which is left to the browser.
const elsewhere = (e) => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey

const detail = () => document.getElementById('project-detail')

export default function Experiments() {
  const reduce = useReducedMotion()
  // Open project (its detailed card replaces the grid), synced with the URL so a project
  // can be linked directly.
  const [open, setOpen] = useState(projectFromHash)
  const [instant, setInstant] = useState(false) // opened by its card growing into it
  const wanted = useRef(open) // the newest request; `open` follows it
  const returnY = useRef(null) // where the page was when a project was opened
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

  const cardOf = (i) => grid.current.querySelectorAll('.holo')[i]

  // Closing: back to where the page was, if that shows the card; else to the card.
  const returnTo = (i) => {
    const r = cardOf(i).getBoundingClientRect()
    const vh = window.innerHeight
    const top = r.top + window.scrollY
    const shows = (y) => y !== null && top >= y + 72 && top + r.height / 2 <= y + vh
    jumpTo(shows(returnY.current) ? returnY.current : Math.max(0, top - Math.max(96, (vh - r.height) / 2)))
    returnY.current = null
  }

  // Shows project `to`, or the grid (null). Its card grows into it and shrinks back when both can be
  // seen; otherwise (from the chat, or with reduced motion) it opens as before. `scroll`: false leaves
  // the page where the browser puts it.
  const go = (to, { animate = true, scroll = true } = {}) => {
    const from = wanted.current
    if (from === to) return // e.g. the Back event after our own history.back()
    wanted.current = to
    const closing = to === null
    if (from === null) returnY.current = window.scrollY
    const start = closing ? detail() : from === null ? cardOf(to) : null
    // Closed from further up the page (the chat): stay there.
    const back = closing && scroll && (start?.getBoundingClientRect().top ?? 0) < window.innerHeight
    const update = (flush, byCard) => {
      flush(() => {
        setInstant(byCard)
        setOpen(wanted.current)
      })
      if (back && wanted.current === null) returnTo(from)
    }
    if (!animate || !canMorph(start)) return update(flushSync, false)
    morph(
      start,
      (flush) => {
        update(flush, true)
        return closing ? cardOf(from) : detail()
      },
      { closing },
    )
  }

  // An old #project/<slug> link opens the project and its address becomes /work/<slug> (no new history entry).
  const rewriteOldLink = (i) => {
    if (i !== null && window.location.hash.startsWith('#project/')) window.history.replaceState(null, '', workUrl(i))
  }
  useEffect(() => {
    rewriteOldLink(open)
    // Only on first load: later changes go through sync() and openProject().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onAddress = useEffectEvent((e) => {
    const i = projectFromHash()
    rewriteOldLink(i)
    // On the entries openProject made, the page's position is ours to restore; on others the browser
    // does it.
    const ours = window.history.scrollRestoration === 'manual'
    // Back on the grid: hand the position back to the browser (for a reload), once it is past this event.
    if (i === null && ours)
      setTimeout(() => wanted.current === null && (window.history.scrollRestoration = 'auto'), 500)
    if (i === wanted.current) return
    pushed.current = false
    // A swipe back on a phone has already animated the page.
    go(i, { animate: ours && !e.hasUAVisualTransition, scroll: ours })
  })
  useEffect(() => {
    const sync = (e) => onAddress(e)
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  const openProject = (i) => {
    window.history.scrollRestoration = 'manual' // for this entry and the new one; go() restores it
    window.history.pushState(null, '', workUrl(i))
    pushed.current = true
    go(i)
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
    go(null)
  }

  // Kairo's chat can open a case study, also at its results or its walk-through (src/chat/commands.js).
  // Opened like a click on its card, so Back closes it again.
  const openFromChat = useEffectEvent(openProject)
  useEffect(() => {
    let timer
    const onDo = ({ detail: c }) => {
      const i = slugs.indexOf(c.arg)
      if (!['open', 'results', 'walkthrough'].includes(c.do) || i < 0) return
      clearTimeout(timer)
      const already = projectFromHash() === i
      if (!already) openFromChat(i)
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
      <SectionHead id="experiments-title" title="Work">
        {capital(countWord(experiments.length))} solo projects from 2026. The code for all of them is on GitHub.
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
          return (
            <li key={n} id={`exp-${n}`} className="holo-card" style={{ '--i': i }}>
              <article className="holo" onPointerMove={tilt} onPointerLeave={untilt} data-cursor-box>
                <span className="holo-glare" aria-hidden="true" />
                <h3>
                  {/* Stretched over the whole card, so clicking anywhere opens the project. A link, so search
                      engines can follow it and Ctrl+click opens a new tab. */}
                  <a
                    href={workUrl(i)}
                    className="holo-open"
                    onClick={(ev) => {
                      if (elsewhere(ev)) return
                      ev.preventDefault()
                      openProject(i)
                    }}
                    data-cursor="open"
                  >
                    {e.title}
                  </a>
                </h3>
                <p className="card-sub">{e.card}</p>
                <p className="card-result">{e.result}</p>
                <p className="card-stack">
                  <span className="sr-only">Built with </span>
                  {e.stack.slice(0, 3).join(', ')}
                </p>
                <span className="card-more" aria-hidden="true">
                  Read the case study
                </span>
              </article>
            </li>
          )
        })}
      </ol>

      {open !== null && (
        <ProjectDetail key={open} project={experiments[open]} index={open} instant={instant} onClose={closeProject} />
      )}
    </section>
  )
}
