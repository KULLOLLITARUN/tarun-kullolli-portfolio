import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from '../hooks.js'
import KairoArt from './mascot/KairoArt.jsx'
import { animateKairo } from './mascot/loop.js'
import ThemePicker from './mascot/ThemePicker.jsx'
import { useSpeech } from './mascot/useSpeech.js'
import { useTourDock } from './mascot/useTourDock.js'

// Kairo in the hero: its speech bubble, the time-of-day picker a click on it opens and, on phones and
// tablets, the alarm clock itself (the drawing and the loop that moves it). On a computer (`orb`) Hero.jsx
// draws Kairo as the orb, and only a round button lies over it; the clock comes out for the tour.
export default function Mascot({ visible, orb = false }) {
  const reduce = useReducedMotion()
  const svg = useRef(null)
  const kairo = useRef(null) // the clock's running animation (mascot/loop.js); null while it is not drawn
  const [bubble, say] = useSpeech({ visible, reduce, kairo })
  const { dock, takeoff, leaving, present } = useTourDock({ svg, kairo, reduce, say, orb })
  const drawn = !orb || !!dock
  useEffect(() => {
    if (!drawn) return
    kairo.current = animateKairo(svg.current, { visible, reduce })
    present()
    return () => {
      kairo.current.stop()
      kairo.current = null
    }
  }, [visible, reduce, drawn, present])

  const [picker, setPicker] = useState(null) // where the picker is open, or null
  const keyBtn = useRef(null)
  // A click rings the alarm and opens (or closes) the picker above Kairo's head.
  const togglePicker = useCallback(() => {
    kairo.current?.ring()
    const b = (svg.current?.querySelector('.mascot-hit') ?? keyBtn.current).getBoundingClientRect()
    setPicker((p) =>
      p ? null : { x: b.left + b.width / 2, y: b.top + 4, left: b.left, head: b.top + b.height * 0.35 },
    )
  }, [])
  // Closing from inside the picker (Esc, choosing a colour) hands focus back to the button, so a
  // keyboard user isn't dropped at the top of the page. A scroll or a click elsewhere leaves it alone.
  const closePicker = useCallback(() => {
    if (document.activeElement?.closest?.('.theme-picker')) keyBtn.current?.focus({ preventScroll: true })
    setPicker(null)
  }, [])

  const shape = orb && !dock ? ' is-orb' : ''
  const still = reduce ? ' is-still' : ''
  const docked = dock
    ? ` is-touring${dock.side ? ` is-aside is-${dock.side}${dock.beside ? ' is-beside' : ''}` : ''}${takeoff ? ' is-landing' : ''}${leaving ? ' is-leaving' : ''}${still}`
    : ''
  const place = dock && {
    left: 0,
    top: 0,
    bottom: 'auto',
    height: dock.h,
    transform: `translate(${dock.x}px, ${dock.y}px)`,
  }

  return (
    <>
      {drawn && (
        <div className={`mascot${visible ? ' is-visible' : ''}${docked}`} style={place} aria-hidden="true">
          <KairoArt ref={svg} onPress={togglePicker} />
        </div>
      )}
      {/* The drawing and the orb are hidden from assistive tech, so a real button lies over them. The
          orb is clicked through it; the clock has its own round target in the drawing. */}
      {visible && (
        <div className={`mascot-bubble-anchor${docked}`} style={place}>
          <button
            ref={keyBtn}
            type="button"
            className={`mascot-key${shape}`}
            data-cursor={shape ? 'colours' : 'alarm'}
            aria-label="Change colours (time of day)"
            aria-haspopup="true"
            aria-expanded={!!picker}
            onClick={togglePicker}
          />
        </div>
      )}
      {/* On the tour the bar is what a screen reader hears. */}
      {dock?.line && visible && (
        <div className={`mascot-bubble-anchor${docked}`} style={place} aria-hidden="true">
          <div className="mascot-bubble" key={dock.line}>
            {dock.line}
          </div>
        </div>
      )}
      {bubble && visible && !dock && (
        <div className={`mascot-bubble-anchor${still}${shape}`}>
          <div className="mascot-bubble" role="status">
            <span>{bubble}</span>
            <button type="button" aria-label="Dismiss" onClick={() => say(null)}>
              ×
            </button>
          </div>
        </div>
      )}
      {picker && visible && createPortal(<ThemePicker at={picker} onClose={closePicker} />, document.body)}
    </>
  )
}
