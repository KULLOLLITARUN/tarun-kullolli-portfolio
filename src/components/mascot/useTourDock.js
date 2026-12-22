import { useEffect, useState } from 'react'
import { dockPose, dockSide } from '../../kairoMotion.js'
import { isNarrow } from '../../theme.js'

// The guided tour (Tour.jsx): Kairo flies out of the hero, parks in the corner above the tour bar,
// looks at each step's element and says its line. Returns where it is parked ({ side, h, x, y }, or
// null in the hero) and whether it is just taking off, when it must not be transitioned yet.
export function useTourDock({ svg, kairo, reduce, say }) {
  const [dock, setDock] = useState(null)
  const [takeoff, setTakeoff] = useState(false)

  useEffect(() => {
    let touring = false
    let side = 'right'
    let timer = 0

    const park = (to) => {
      // On phones it stands in the tour bar's own slot, always on the right.
      const slot = isNarrow() && document.querySelector('.tour-kairo')
      if (slot) {
        const r = slot.getBoundingClientRect()
        const h = Math.round(Math.min(r.height, r.width / 0.8))
        side = 'right'
        return { side, h, x: Math.round(r.left + (r.width - h * 0.8) / 2), y: Math.round(r.bottom - h) }
      }
      side = to
      const bar = document.querySelector('.tour')?.offsetHeight ?? 90
      return { side, ...dockPose(window.innerWidth, window.innerHeight, bar, side) }
    }

    const onStep = ({ detail: { line, target } }) => {
      const el = target ? document.querySelector(target) : null
      const box = el?.getBoundingClientRect()
      const to = dockSide(box ? box.left + box.width / 2 : null, window.innerWidth)
      kairo.current.tour(true)
      if (touring || reduce) setDock(park(to))
      else {
        const from = svg.current.parentElement.getBoundingClientRect()
        setDock({ side: to, h: from.height, x: from.left, y: from.top })
        setTakeoff(true)
        timer = setTimeout(() => {
          setTakeoff(false)
          setDock(park(to))
        }, 60)
      }
      touring = true
      kairo.current.lookAt(el)
      kairo.current.hop()
      say(line, 600000) // until the next step replaces it, or the tour ends
    }
    const onEnd = () => {
      touring = false
      clearTimeout(timer)
      setTakeoff(false)
      setDock(null)
      kairo.current.tour(false)
      say(null)
    }
    // Also after a resize has re-rendered the bar for the new width (Tour.jsx).
    const onLayout = () => touring && setDock(park(side))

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
  }, [svg, kairo, reduce, say])

  return { dock, takeoff }
}
