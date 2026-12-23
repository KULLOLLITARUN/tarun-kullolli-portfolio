import { useEffect, useRef } from 'react'
import { clamp01, randUnit, rnd, TAU } from '../math.js'
import { curve, fillWindow, heroOrb, trail } from '../orb/flight.js'
import { orbController } from '../orb/orbController.js'
import { ASSEMBLE, EASE } from '../orb/orbTheme.js'

// The intro: when the chat wakes, particles lift off the name and gather into the orb. One fixed
// full-window canvas, drawn only while they fly. Decorative (aria-hidden).

const COUNT = 700
export default function OrbGather() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const size = {}
    const release = fillWindow(canvas, ctx, size)

    let raf = 0
    let start = 0 // when it began (ms); its progress is the orb's own wakeT, so both land together
    let gather = []

    const buildGather = () => {
      const n = document.querySelector('.hero-name')?.getBoundingClientRect()
      if (!n || !n.width) return false
      const yaw = orbController.yaw
      gather = Array.from({ length: COUNT }, () => {
        const v = randUnit()
        return {
          sx: n.left + Math.random() * n.width,
          sy: n.top + Math.random() * n.height,
          ox: v[0] * Math.cos(yaw) + v[2] * Math.sin(yaw),
          oy: v[1] * 0.96,
          oz: -v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw),
          d: Math.random(),
          bend: rnd(-0.3, 0.3),
          size: rnd(1, 2.4),
          a: rnd(0.6, 1),
        }
      })
      return true
    }

    const drawGather = (orb) => {
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      for (const q of gather) {
        const k = clamp01((orbController.wakeT - q.d * ASSEMBLE.spread) / (1 - ASSEMBLE.spread))
        if (k >= 1) continue
        const f = 1 / (1 - q.oz * 0.12)
        const at = (kk) =>
          curve(
            q.sx,
            q.sy,
            orb.x + q.ox * orb.r * f,
            orb.y + q.oy * orb.r * f,
            EASE.outCubic(kk),
            Math.sin(kk * Math.PI) * q.bend,
          )
        const [x, y] = at(k)
        const al = q.a * (k <= 0 ? 0.5 : clamp01(k / 0.1)) * clamp01((1 - k) / 0.15)
        ctx.strokeStyle = `rgba(255,248,235,${al})`
        ctx.fillStyle = ctx.strokeStyle
        if (k <= 0) {
          ctx.beginPath()
          ctx.arc(x, y, q.size * 0.7, 0, TAU)
          ctx.fill()
        } else {
          const [x0, y0] = trail(at(Math.max(0, k - 0.02)), [x, y])
          ctx.lineWidth = q.size
          ctx.beginPath()
          ctx.moveTo(x0, y0)
          ctx.lineTo(x, y)
          ctx.stroke()
        }
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    const frame = (now) => {
      const orb = heroOrb()
      ctx.clearRect(0, 0, size.w, size.h)
      if (orbController.wakeT >= 1 && now - start > 400) {
        raf = 0
        canvas.style.display = 'none'
        return
      }
      if (orb) drawGather(orb)
      raf = requestAnimationFrame(frame)
    }
    const onWake = () => {
      if (!buildGather()) return
      start = performance.now()
      canvas.style.display = 'block'
      if (!raf) raf = requestAnimationFrame(frame)
    }
    window.addEventListener('orb-wake', onWake)

    return () => {
      window.removeEventListener('orb-wake', onWake)
      cancelAnimationFrame(raf)
      release()
    }
  }, [])

  return <canvas ref={ref} className="orb-gather" aria-hidden="true" />
}
