import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../hooks.js'

const POINTABLE = 'a, button:not(:disabled), [role="button"], [role="option"], [role="switch"], summary'
const PAD = 6 // from the element to the frame (px)
const LOOSE = 16 // how much wider the frame starts before it closes in (px)
const SPEED = 16
const REST_FRAMES = 40 // keeps watching this long after the last change, then stops

// Four corners that snap round whatever the mouse points at, like a detection box. The normal pointer
// stays. Mouse and trackpad only; nothing runs while nothing moves.
export default function Reticle() {
  const root = useRef(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const frame = root.current
    const corners = [...frame.children]
    let target = null
    let box = null // left, top, right, bottom as drawn
    let arrived = false
    let left = 0 // when the last element was let go of
    let still = 0
    let raf = 0
    let last = 0

    const wake = () => {
      still = 0
      if (raf || !target) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const release = (now) => {
      if (!target) return
      target = null
      left = performance.now()
      frame.classList.remove('is-on')
      frame.classList.toggle('is-cut', now)
    }

    function tick(now) {
      raf = 0
      if (!target) return
      // What it was on can go away under a resting mouse (the rocket, a closed menu).
      if (!target.isConnected || getComputedStyle(target).visibility === 'hidden') return release(true)
      const r = target.getBoundingClientRect()
      const goal = [r.left - PAD, r.top - PAD, r.right + PAD, r.bottom + PAD]
      const [l, t, rt, b] = goal
      if (!box) box = [l - LOOSE, t - LOOSE, rt + LOOSE, b + LOOSE]
      // Once there it holds on exactly, so it does not trail behind while the page scrolls.
      const k = reduce || arrived ? 1 : 1 - Math.exp(-Math.min((now - last) / 1000, 0.05) * SPEED)
      last = now
      const before = box.join()
      box = box.map((v, i) => v + (goal[i] - v) * k)
      if (box.every((v, i) => Math.abs(goal[i] - v) < 0.4)) {
        arrived = true
        box = goal
      }
      still = box.join() === before ? still + 1 : 0
      corners.forEach((c, i) => {
        c.style.transform = `translate(${box[i % 2 ? 2 : 0]}px, ${box[i < 2 ? 1 : 3]}px)`
      })
      if (still < REST_FRAMES) raf = requestAnimationFrame(tick)
    }

    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      const el = e.target instanceof Element ? e.target.closest(POINTABLE) : null
      // A project card is one big button, so the frame goes round the whole card.
      const next = el?.matches('.holo-open') ? el.closest('.holo') : el
      if (next === target) return wake()
      if (!next) return release(false)
      // From one thing straight to the next it glides; otherwise it closes in on the new one.
      if (!target && performance.now() - left > 250) box = null
      target = next
      arrived = false
      frame.classList.remove('is-cut')
      frame.classList.add('is-on')
      wake()
    }
    const cut = () => release(true)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', wake)
    // A click often replaces what was pointed at: let go until the mouse moves again.
    window.addEventListener('click', cut, true)
    window.addEventListener('blur', cut)
    document.addEventListener('pointerleave', cut)
    return () => {
      cancelAnimationFrame(raf)
      release(true)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', wake)
      window.removeEventListener('click', cut, true)
      window.removeEventListener('blur', cut)
      document.removeEventListener('pointerleave', cut)
    }
  }, [reduce])

  return (
    <div ref={root} className="reticle" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </div>
  )
}
