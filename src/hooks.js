import { useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { dockPose } from './kairoMotion.js'
import { isNarrow, NARROW_QUERY } from './theme.js'

// Boolean flag persisted in localStorage (storage failures are ignored). An `initial` value (from
// the URL) is used for this visit only: it is saved once the visitor changes the flag themselves.
export function useStoredFlag(key, initial) {
  const [value, setValue] = useState(() => {
    if (initial !== undefined) return initial
    try {
      return localStorage.getItem(key) === '1'
    } catch {
      return false
    }
  })
  const touched = useRef(initial === undefined)
  const set = useCallback((next) => {
    touched.current = true
    setValue(next)
  }, [])
  useEffect(() => {
    if (!touched.current) return
    try {
      localStorage.setItem(key, value ? '1' : '0')
    } catch {
      /* private mode etc. */
    }
  }, [key, value])
  return [value, set]
}

export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduce, setReduce] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setReduce(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduce
}

// True on phone-width screens (theme.js NARROW_QUERY); updates when the window is resized.
export function useNarrow() {
  const [narrow, setNarrow] = useState(isNarrow)
  useEffect(() => {
    const mq = window.matchMedia(NARROW_QUERY)
    const onChange = () => setNarrow(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return narrow
}

const NAV_OFFSET = -72
let lenis = null

// Lenis smooth scrolling; off when the user prefers reduced motion.
export function useSmoothScroll(enabled) {
  useEffect(() => {
    if (!enabled) return
    // No anchor offset: Lenis already honours each target's CSS scroll-margin-top (72px on sections).
    lenis = new Lenis({ autoRaf: true, lerp: 0.09, anchors: true })
    return () => {
      lenis.destroy()
      lenis = null
    }
  }, [enabled])
}

// Scroll positions (px) at which each section's particle station has fully formed, keyed by
// section id. Written every frame by the particle scene; empty without it.
export const stationDone = {}

export function scrollToId(id, duration = 1.4) {
  const el = document.getElementById(id)
  if (!el) return
  // Lenis subtracts the element's scroll-margin-top itself, so only make up what that leaves short of
  // the nav (adding NAV_OFFSET on top of a 72px margin parked sections 144px down).
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  if (lenis) lenis.scrollTo(el, { offset: id === 'top' ? 0 : Math.min(0, NAV_OFFSET + margin), duration })
  else el.scrollIntoView({ block: 'start' })
}

// Like scrollToId, but goes on far enough for the section's particles to finish forming it
// (used by the tour, which then holds still on each section).
export function scrollToStation(id) {
  const el = document.getElementById(id)
  const done = stationDone[id]
  if (!el || done === undefined || !lenis) return scrollToId(id)
  const top = el.getBoundingClientRect().top + window.scrollY + NAV_OFFSET
  lenis.scrollTo(Math.max(top, Math.ceil(done) + 2), { duration: 1.4 })
}

// A tour stop on a phone, where the tour bar holds Kairo: `head` (the heading) just under the nav,
// with `fit` (the first card) ending above the tour bar. When both don't fit between the nav and the
// bar, the card wins: its top goes just under the nav and the heading scrolls out of view, rather
// than half under the nav.
export function scrollToFit(head, fit = head) {
  const h = document.querySelector(head)
  const f = document.querySelector(fit) ?? h
  if (!h) return
  const y = window.scrollY
  const navBottom = document.querySelector('.nav')?.getBoundingClientRect().bottom ?? 72
  const barTop = document.querySelector('.tour')?.getBoundingClientRect().top ?? window.innerHeight
  const hr = h.getBoundingClientRect()
  const fr = f.getBoundingClientRect()
  const headY = hr.top + y - navBottom - 16
  const fitTopY = fr.top + y - navBottom - 16
  const fits = fr.bottom - hr.top <= barTop - 16 - (navBottom + 16)
  const top = Math.max(0, fits ? Math.max(headY, fr.bottom + y - (barTop - 16)) : fitTopY)
  if (lenis) lenis.scrollTo(top, { duration: 1.4 })
  else window.scrollTo(0, top)
}

// A tour stop on one project card (the cards sit two by two, so each row needs its own position):
// far enough for that card's particles to have formed it, with its bottom above the tour bar and
// the parked Kairo, but never pushing its top under the nav.
export function scrollToCard(id) {
  const el = document.getElementById(id)
  if (!el || !lenis) return scrollToId(id)
  const y = window.scrollY
  const r = el.getBoundingClientRect()
  const vh = window.innerHeight
  const bar = document.querySelector('.tour')?.offsetHeight ?? 90
  const kairoTop = dockPose(window.innerWidth, vh, bar, 'right').y
  const formed = Math.ceil(stationDone[id] ?? 0) + 2
  const clearBelow = r.bottom + y - (kairoTop - 16)
  const clearNav = r.top + y + NAV_OFFSET - 16
  lenis.scrollTo(Math.min(Math.max(formed, clearBelow), clearNav), { duration: 1.4 })
}
