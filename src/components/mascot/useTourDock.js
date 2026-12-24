import { useCallback, useEffect, useRef, useState } from 'react'
import { tourBarShift } from '../../hooks.js'
import { dockPose, dockSide } from '../../kairoMotion.js'

// Room for Kairo and its bubble beside the tour bar; anything narrower has them above it.
const BESIDE = '(min-width: 1400px)'

// The guided tour (Tour.jsx): Kairo the clock looks at each stop and hops. On phones and tablets it flies
// out of the hero into its slot in the tour bar. On a computer (`orb`) the orb's particles build a small
// one beside or above the bar (OrbToClock.jsx), on the side away from what it shows, with the stop's line in a
// bubble. Returns where it is parked ({ h, x, y, side, beside, line }, or null in the hero) and whether it is
// just taking off, when it must not be transitioned yet, or `leaving`: at the end of the tour it stays
// where it is while it breaks into particles, until they are home (OrbToClock.jsx); `present` has a newly drawn clock join in.
export function useTourDock({ svg, kairo, reduce, say, orb }) {
  const [dock, setDock] = useState(null)
  const [takeoff, setTakeoff] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const stop = useRef(null) // what it is showing: { el, line, side, above }

  const present = useCallback(() => {
    if (!kairo.current || !stop.current) return // on a computer the clock is only drawn once parked
    kairo.current.tour(true)
    kairo.current.lookAt(stop.current.el)
    kairo.current.hop()
  }, [kairo])

  useEffect(() => {
    let timer = 0

    const park = () => {
      const { side, line, above } = stop.current
      if (orb) {
        const bar = document.querySelector('.tour')?.offsetHeight ?? 90
        const beside = !above && window.matchMedia(BESIDE).matches
        setDock({ ...dockPose(window.innerWidth, window.innerHeight, bar, side, beside), side, beside, line })
        return
      }
      const r = document.querySelector('.tour-kairo')?.getBoundingClientRect()
      if (!r) return
      const h = Math.round(Math.min(r.height, r.width / 0.8, 110))
      setDock({
        h,
        x: Math.round(r.left + (r.width - h * 0.8) / 2),
        y: Math.round(r.bottom - tourBarShift() - h),
      })
    }

    const onStep = ({ detail: { target, line, above } }) => {
      say(null) // the tour does the talking
      setLeaving(false)
      const first = !stop.current
      const el = target ? document.querySelector(target) : null
      const box = el?.getBoundingClientRect()
      const side = dockSide(box ? box.left + box.width / 2 : null, window.innerWidth)
      stop.current = { el, line, side, above }
      if (!first || reduce || orb) park()
      else {
        const from = svg.current.parentElement.getBoundingClientRect()
        setDock({ h: from.height, x: from.left, y: from.top })
        setTakeoff(true)
        timer = setTimeout(() => {
          setTakeoff(false)
          park()
        }, 60)
      }
      present()
    }
    const onHome = () => {
      if (stop.current) return // a new tour has already begun
      setLeaving(false)
      setDock(null)
      kairo.current?.tour(false)
    }
    const onEnd = ({ detail }) => {
      if (!stop.current) return
      stop.current = null
      clearTimeout(timer)
      setTakeoff(false)
      if (detail.bye && !reduce) setLeaving(true)
      else onHome()
    }
    const onWave = () => kairo.current?.wave()
    // Also after a resize has re-rendered the bar for the new width (Tour.jsx).
    const onLayout = () => stop.current && park()

    window.addEventListener('kairo-tour', onStep)
    window.addEventListener('kairo-tour-end', onEnd)
    window.addEventListener('kairo-wave', onWave)
    window.addEventListener('kairo-home', onHome)
    window.addEventListener('resize', onLayout)
    window.addEventListener('kairo-tour-layout', onLayout)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('kairo-tour', onStep)
      window.removeEventListener('kairo-tour-end', onEnd)
      window.removeEventListener('kairo-wave', onWave)
      window.removeEventListener('kairo-home', onHome)
      window.removeEventListener('resize', onLayout)
      window.removeEventListener('kairo-tour-layout', onLayout)
    }
  }, [svg, kairo, reduce, say, orb, present])

  return { dock, takeoff, leaving, present }
}
