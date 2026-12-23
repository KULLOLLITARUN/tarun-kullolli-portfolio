import { useEffect, useState } from 'react'
import { tourBarShift } from '../../hooks.js'

// The guided tour (Tour.jsx) on phones and tablets: Kairo the clock flies out of the hero into its slot
// in the tour bar and looks at each step's element. Returns where it is parked ({ h, x, y }, or null in
// the hero) and whether it is just taking off, when it must not be transitioned yet. The orb stays put.
export function useTourDock({ svg, kairo, reduce, say, orb }) {
  const [dock, setDock] = useState(null)
  const [takeoff, setTakeoff] = useState(false)

  useEffect(() => {
    let touring = false
    let timer = 0

    const park = () => {
      const r = document.querySelector('.tour-kairo')?.getBoundingClientRect()
      if (!r) return
      const h = Math.round(Math.min(r.height, r.width / 0.8, 110))
      setDock({
        h,
        x: Math.round(r.left + (r.width - h * 0.8) / 2),
        y: Math.round(r.bottom - tourBarShift() - h),
      })
    }

    const onStep = ({ detail: { target } }) => {
      say(null) // the tour bar does the talking
      if (orb) return
      kairo.current.tour(true)
      if (touring || reduce) park()
      else {
        const from = svg.current.parentElement.getBoundingClientRect()
        setDock({ h: from.height, x: from.left, y: from.top })
        setTakeoff(true)
        timer = setTimeout(() => {
          setTakeoff(false)
          park()
        }, 60)
      }
      touring = true
      kairo.current.lookAt(target ? document.querySelector(target) : null)
      kairo.current.hop()
    }
    const onEnd = () => {
      if (!touring) return
      touring = false
      clearTimeout(timer)
      setTakeoff(false)
      setDock(null)
      kairo.current.tour(false)
    }
    // Also after a resize has re-rendered the bar for the new width (Tour.jsx).
    const onLayout = () => touring && park()

    window.addEventListener('kairo-tour', onStep)
    window.addEventListener('kairo-tour-end', onEnd)
    window.addEventListener('resize', onLayout)
    window.addEventListener('kairo-tour-layout', onLayout)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('kairo-tour', onStep)
      window.removeEventListener('kairo-tour-end', onEnd)
      window.removeEventListener('resize', onLayout)
      window.removeEventListener('kairo-tour-layout', onLayout)
    }
  }, [svg, kairo, reduce, say, orb])

  return { dock, takeoff }
}
