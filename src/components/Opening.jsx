import { useEffect, useLayoutEffect, useRef } from 'react'
import { beginOpening, endOpening, openingSeen } from '../opening/state.js'

const loadFilm = () => import('../opening/film.js')
const CUT_MS = 300 // .opening in styles.css

// What the opening is drawn on, under the particle scene. Hero.jsx decides when it plays: `ready` once the
// word's font is there, `cut` when the visitor skips it.
export default function Opening({ ready, cut, onStart, onFly, onEnd, onFail }) {
  const canvas = useRef(null)
  const welcome = useRef(null)

  // The particle scene must know from its very first frame.
  useLayoutEffect(() => {
    beginOpening()
    return endOpening
  }, [])
  useEffect(() => {
    openingSeen()
    loadFilm().catch(() => {}) // fetched while the font loads; a failure is handled below
  }, [])

  useEffect(() => {
    if (!ready || cut) return
    let stop = null
    let alive = true
    loadFilm()
      .then(({ playOpening }) => {
        if (alive) stop = playOpening(canvas.current, welcome.current, { onStart, onFly, onEnd, onFail })
      })
      .catch(() => alive && onFail())
    return () => {
      alive = false
      stop?.()
    }
  }, [ready, cut, onStart, onFly, onEnd, onFail])

  useEffect(() => {
    if (!cut) return
    endOpening()
    const t = setTimeout(onEnd, CUT_MS)
    return () => clearTimeout(t)
  }, [cut, onEnd])

  return (
    <div className={`opening${cut ? ' is-cut' : ''}`}>
      <canvas ref={canvas} className="opening-film" />
      <div ref={welcome} className="opening-welcome" />
    </div>
  )
}
