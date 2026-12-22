import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from '../hooks.js'
import KairoArt from './mascot/KairoArt.jsx'
import { animateKairo } from './mascot/loop.js'
import ThemePicker from './mascot/ThemePicker.jsx'
import { useSpeech } from './mascot/useSpeech.js'
import { useTourDock } from './mascot/useTourDock.js'

// Kairo, the alarm clock that stands in the hero: the drawing, the loop that moves it, its speech
// bubble and the time-of-day picker a click on it opens. With the orb as the avatar (`hideArt`) the
// drawing stays hidden until the tour, but still takes the clicks.
export default function Mascot({ visible, hideArt = false }) {
  const reduce = useReducedMotion()
  const svg = useRef(null)
  const kairo = useRef(null) // the running animation (mascot/loop.js)
  useEffect(() => {
    kairo.current = animateKairo(svg.current, { visible, reduce })
    return () => kairo.current.stop()
  }, [visible, reduce])

  const [bubble, say] = useSpeech({ visible, reduce, kairo })
  const { dock, takeoff } = useTourDock({ svg, kairo, reduce, say })

  const [picker, setPicker] = useState(null) // where the picker is open, or null
  const keyBtn = useRef(null)
  // A click rings the alarm and opens (or closes) the picker above Kairo's head.
  const togglePicker = useCallback(() => {
    kairo.current.ring()
    const b = svg.current.querySelector('.mascot-hit').getBoundingClientRect()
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

  // The click target, focus ring and bubble follow the orb's size while it stands in for Kairo.
  const asOrb = hideArt && !dock
  const orb = asOrb ? ' is-orb' : ''
  const still = reduce ? ' is-still' : ''
  const docked = dock ? ` is-touring is-${dock.side}${takeoff ? ' is-landing' : ''}${still}` : ''
  const place = dock && {
    left: 0,
    top: 0,
    bottom: 'auto',
    height: dock.h,
    transform: `translate(${dock.x}px, ${dock.y}px)`,
  }

  return (
    <>
      <div
        className={`mascot${visible ? ' is-visible' : ''}${hideArt ? ' is-orb' : ''}${docked}`}
        style={place}
        aria-hidden="true"
      >
        <KairoArt ref={svg} asOrb={asOrb} cursor={hideArt ? 'colours' : 'alarm'} onPress={togglePicker} />
      </div>
      {/* The drawing is hidden from assistive tech, so the keyboard gets a real button over it. */}
      {visible && (
        <div className={`mascot-bubble-anchor${docked}`} style={place}>
          <button
            ref={keyBtn}
            type="button"
            className={`mascot-key${orb}`}
            aria-label="Change colours (time of day)"
            aria-haspopup="true"
            aria-expanded={!!picker}
            onClick={togglePicker}
          />
        </div>
      )}
      {bubble && (visible || dock) && (
        <div className={`mascot-bubble-anchor is-say${still}${orb}${docked}`} style={place}>
          {/* On the tour the tour bar announces the line, so this isn't a live region then. */}
          <div className="mascot-bubble" role={dock ? undefined : 'status'}>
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
