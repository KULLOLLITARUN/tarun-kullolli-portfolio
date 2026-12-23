import { flushSync } from 'react-dom'

// One card growing into its case study, and back: the browser's own View Transitions, which animate
// between a picture of the page before a change and the page after it. The times are in styles.css.

const NAME = 'project'
let clearLast = null // takes the names off the transition that is still running, if any

// Whether `el` can be animated: the browser can do it, the visitor is fine with motion, and enough of
// `el` is on screen to be followed by eye.
export function canMorph(el) {
  if (!el || !document.startViewTransition) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const { top, bottom, height } = el.getBoundingClientRect()
  const shown = Math.min(bottom, window.innerHeight) - Math.max(top, 0)
  return shown >= Math.min(height, window.innerHeight) * 0.4
}

// Runs `update`, which changes the page and returns the element that `start` turns into.
export function morph(start, update, { closing = false } = {}) {
  clearLast?.()
  const root = document.documentElement
  let end = null
  const clear = () => {
    start.style.viewTransitionName = ''
    if (end) end.style.viewTransitionName = ''
    if (clearLast !== clear) return
    clearLast = null
    root.classList.remove('is-morphing', 'is-closing')
  }
  clearLast = clear
  start.style.viewTransitionName = NAME
  root.classList.add('is-morphing')
  root.classList.toggle('is-closing', closing)

  const transition = document.startViewTransition(() => {
    start.style.viewTransitionName = ''
    const el = update(flushSync)
    // A newer transition has taken the name over: this one only has to leave the page up to date.
    if (clearLast !== clear || !el) return
    end = el
    end.style.viewTransitionName = NAME
  })
  // `ready` fails when a transition is skipped (a hidden tab, or a newer one). The page is still updated.
  transition.ready.catch(() => {})
  transition.finished.then(clear, clear)
}
