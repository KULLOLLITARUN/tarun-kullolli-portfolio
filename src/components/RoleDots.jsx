import { useEffect, useRef } from 'react'
import { approach, smoothstep, TAU } from '../math.js'

const PAD = 14 // room round the text for the dots to move in (px)
const REACH = 1.6 // the circle's radius, in font sizes
const DRIFT = 1.4 // how far each dot wanders (px)
const PUSH = 3.2 // how far the mouse pushes them outward (px)
const GRID = 1.45 // px between dots, close enough to keep the letters readable
const EDGE = 6 // it opens this close to the text (px)
const CAN_HOVER = window.matchMedia('(hover: hover) and (pointer: fine)').matches

// The letters of `text` as dots, measured from where each one really is on the page.
function sampleLetters(text) {
  const box = text.getBoundingClientRect()
  const scale = 2
  const c = document.createElement('canvas')
  c.width = Math.ceil(box.width * scale)
  c.height = Math.ceil(box.height * scale)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  const css = getComputedStyle(text)
  ctx.scale(scale, scale)
  ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
  const m = ctx.measureText('H')
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = m
  for (const ch of text.querySelectorAll('.char')) {
    const r = ch.getBoundingClientRect()
    ctx.fillText(ch.textContent, r.left - box.left, r.top - box.top + (r.height - up - down) / 2 + up)
  }
  const { data } = ctx.getImageData(0, 0, c.width, c.height)
  const dots = []
  for (let y = GRID / 2; y < box.height; y += GRID)
    for (let x = GRID / 2; x < box.width; x += GRID) {
      const i = Math.floor(y * scale) * c.width + Math.floor(x * scale)
      if (data[i * 4 + 3] > 110) dots.push({ x, y, seed: Math.random() })
    }
  return dots
}

// The job title opens up into dots under the mouse, like the name above it (spotlight() in
// particles/NameField.jsx) but in a smaller circle. Nothing is drawn unless the mouse is on it.
export default function RoleDots({ textRef }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const text = textRef.current
    const canvas = canvasRef.current
    if (!CAN_HOVER || !text || !canvas) return
    const ctx = canvas.getContext('2d')
    const mouse = { x: 0, y: 0 } // on the screen
    const at = { x: 0, y: 0 } // the circle's centre, in the text; it follows the mouse a little behind
    let dots = []
    let size = ''
    let reach = 0
    let open = 0
    let raf = 0
    let last = 0

    const measure = (box) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const now = `${box.width} ${box.height} ${dpr}`
      if (now === size) return
      size = now
      dots = sampleLetters(text)
      reach = parseFloat(getComputedStyle(text).fontSize) * REACH
      canvas.width = Math.ceil((box.width + PAD * 2) * dpr)
      canvas.height = Math.ceil((box.height + PAD * 2) * dpr)
      canvas.style.width = `${canvas.width / dpr}px`
      canvas.style.height = `${canvas.height / dpr}px`
      ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr)
    }

    // A little before the mouse reaches the letters, like the name.
    const isOver = (x, y, box) => x > -EDGE && x < box.width + EDGE && y > -EDGE && y < box.height + EDGE
    const clear = () => ctx.clearRect(-PAD, -PAD, canvas.width, canvas.height)
    const setMask = (mask) => Object.assign(text.style, { webkitMaskImage: mask, maskImage: mask })

    const frame = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      const box = text.getBoundingClientRect() // it moves when the page scrolls under a still mouse
      const x = mouse.x - box.left
      const y = mouse.y - box.top
      const over = isOver(x, y, box)
      open = approach(open, over ? 1 : 0, dt, 12)
      if (over) {
        at.x = approach(at.x, x, dt, 10)
        at.y = approach(at.y, y, dt, 10)
      }
      const sec = t / 1000
      clear()
      if (!over && open < 0.01) {
        open = 0
        raf = 0
        setMask('')
        return
      }
      ctx.fillStyle = getComputedStyle(text).color
      for (const d of dots) {
        const dx = d.x - at.x
        const dy = d.y - at.y
        const far = Math.hypot(dx, dy)
        if (far > reach) continue
        const near = 1 - smoothstep(reach * 0.55, reach, far)
        // The same movement as the name's dots (nameVertex in particles/shaders.js): pushed away from
        // the mouse, drifting, and twinkling at their own pace.
        const push = (PUSH * (1 - smoothstep(0, reach, far))) / Math.max(far, 0.001)
        const px = d.x + dx * push + Math.sin(sec * 3 + d.seed * 40) * DRIFT * near
        const py = d.y + dy * push + Math.cos(sec * 2.6 + d.seed * 70) * DRIFT * near
        const twinkle = 0.82 + 0.18 * Math.sin(sec * (1.5 + d.seed * 2) + d.seed * 80)
        ctx.globalAlpha = (0.6 + 0.4 * d.seed) * twinkle * near * open
        ctx.beginPath()
        ctx.arc(px, py, 0.5 + d.seed * 0.35, 0, TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      setMask(
        `radial-gradient(circle ${reach.toFixed(1)}px at ${at.x.toFixed(1)}px ${at.y.toFixed(1)}px, rgba(0,0,0,${(1 - open).toFixed(3)}) 55%, #000 100%)`,
      )
      raf = requestAnimationFrame(frame)
    }

    const onMove = (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      if (raf) return
      const box = text.getBoundingClientRect()
      if (!isOver(mouse.x - box.left, mouse.y - box.top, box)) return
      // Not while the letters are still arriving.
      const chars = text.querySelectorAll('.char')
      if (getComputedStyle(chars[chars.length - 1]).opacity !== '1') return
      measure(box)
      at.x = mouse.x - box.left
      at.y = mouse.y - box.top
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const onLeave = () => Object.assign(mouse, { x: -1e4, y: -1e4 })

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(raf)
      setMask('')
    }
  }, [textRef])

  return <canvas ref={canvasRef} className="role-dots" aria-hidden="true" />
}
