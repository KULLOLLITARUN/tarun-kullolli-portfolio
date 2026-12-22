import { useEffect, useLayoutEffect, useRef } from 'react'
import { availableThemes, setTheme, themeState } from '../../theme.js'

const NAV_H = 80

// The time-of-day picker, opened by clicking Kairo. It sits above Kairo's head; if that would run
// under the nav, to the left of the head; failing that (narrow phones), just below the top of the
// head. Esc, scrolling or a click elsewhere closes it.
export default function ThemePicker({ at, onClose }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const clampX = (x) => Math.min(Math.max(x, 12 + w / 2), innerWidth - 12 - w / 2)
    let left = clampX(at.x)
    let top = at.y - h
    if (top < NAV_H) {
      if (at.left - w - 16 >= 12) {
        left = at.left - 16 - w / 2
        top = Math.max(NAV_H, at.head - h / 2)
      } else top = at.y + 8
    }
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }, [at])

  useEffect(() => {
    box.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
    const onKey = (e) => e.key === 'Escape' && onClose()
    const onDown = (e) => !box.current?.contains(e.target) && !e.target.closest?.('.mascot-hit') && onClose()
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', onClose, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onClose)
    }
  }, [onClose])

  return (
    <div
      ref={box}
      className="theme-picker"
      role="group"
      aria-label="Time of day colours"
      style={{ left: at.x, top: at.y }}
    >
      <span className="theme-picker-label mono">Time of day</span>
      <div className="theme-picker-row">
        {availableThemes().map((t) => (
          <button
            key={t.id}
            type="button"
            className="theme-swatch"
            aria-pressed={themeState.id === t.id}
            style={{ '--a': t.swatch?.[0] ?? `rgb(${t.tickA})`, '--b': t.swatch?.[1] ?? `rgb(${t.accent})` }}
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect()
              setTheme(t.id, { x: b.left + b.width / 2, y: b.top + b.height / 2 })
              onClose()
            }}
          >
            <span className="theme-swatch-dot" aria-hidden="true" />
            <span className="theme-swatch-name">{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
