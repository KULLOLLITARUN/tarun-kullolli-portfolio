import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { profile } from '../data.js'
import { scrollToId } from '../hooks.js'
import { isRealLink } from '../links.js'

// Sparks that stream from the rocket up to the top of the screen while the page scrolls up.
const SPARKS = ['#ffd27a', '#ffb340', '#ff7a10', '#fffdf8', '#7dd3fc']
function spray(btn) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const r = btn.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  const made = []
  // Safety net: if an animation never finishes (tab hidden mid-flight), still clean everything up.
  setTimeout(() => made.forEach((n) => n.remove()), 3000)
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('span')
    made.push(s)
    const size = 1.5 + Math.random() * 2,
      len = 14 + Math.random() * 34
    s.setAttribute('aria-hidden', 'true')
    s.style.cssText = `position:fixed;left:${cx - size / 2}px;top:${cy}px;width:${size}px;height:${len}px;border-radius:${size}px;pointer-events:none;z-index:39;background:${SPARKS[i % SPARKS.length]};box-shadow:0 0 8px ${SPARKS[i % SPARKS.length]}`
    document.body.appendChild(s)
    const dx = (Math.random() - 0.5) * 56
    const rise = cy + 40 + Math.random() * 60
    const a = s.animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.4}px,${-rise * 0.5}px) scale(1,1.4)`, opacity: 0.9, offset: 0.5 },
        { transform: `translate(${dx}px,${-rise}px) scale(1,2.2)`, opacity: 0 },
      ],
      {
        duration: 560 + Math.random() * 420,
        delay: 220 + i * 10,
        easing: 'cubic-bezier(0.55, 0, 1, 0.45)',
        fill: 'backwards',
      },
    )
    a.onfinish = () => s.remove()
  }
  // The rocket itself: a copy lifts off from the button and shoots up past the top of the screen.
  const icon = btn.querySelector('.rocket-icon')
  if (!icon) return
  const ship = icon.cloneNode(true)
  const ir = icon.getBoundingClientRect()
  ship.style.cssText = `position:fixed;left:${ir.left}px;top:${ir.top}px;width:${ir.width}px;height:${ir.height}px;overflow:visible;pointer-events:none;z-index:41`
  document.body.appendChild(ship)
  made.push(ship)
  const flame = ship.querySelector('.rocket-flame')
  if (flame) {
    flame.style.transformBox = 'fill-box'
    flame.style.transformOrigin = '50% 0'
    flame.animate([{ transform: 'scaleY(1.2)' }, { transform: 'scaleY(2.2)' }], {
      duration: 90,
      direction: 'alternate',
      iterations: Infinity,
    })
  }
  const flight = ship.animate(
    [
      { transform: 'translate(0,0) rotate(0deg)' },
      { transform: 'translate(0,-12px) rotate(-2deg)', offset: 0.15 },
      { transform: `translate(0,${-(ir.top + ir.height + 80)}px) rotate(1deg)` },
    ],
    { duration: 950, easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)', fill: 'forwards' },
  )
  flight.onfinish = () => ship.remove()
}

// Arrival: the rocket is built from particles. Dots sampled from the icon's own pixels drift in from
// around the button and settle into the rocket's shape, then the real icon takes over.
function assemble(btn, onDone) {
  const svg = btn && btn.querySelector('.rocket-icon')
  if (!svg) {
    onDone()
    return () => {}
  }
  let raf = 0
  let canvas = null
  let dead = false
  const img = new Image()
  img.onload = () => {
    if (dead) return
    try {
      const w = Math.round(svg.getAttribute('width')),
        h = Math.round(svg.getAttribute('height'))
      const off = document.createElement('canvas')
      off.width = w
      off.height = h
      const octx = off.getContext('2d', { willReadFrequently: true })
      octx.drawImage(img, 0, 0, w, h)
      const px = octx.getImageData(0, 0, w, h).data
      const pts = []
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          if (px[i + 3] > 140) pts.push({ x, y, c: `rgb(${px[i]},${px[i + 1]},${px[i + 2]})` })
        }
      // Where the icon will sit once the button has finished sliding in.
      const r = btn.getBoundingClientRect()
      const lift = new DOMMatrix(getComputedStyle(btn).transform).m42
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2 - lift
      const S = 300,
        dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas = document.createElement('canvas')
      canvas.width = canvas.height = S * dpr
      canvas.setAttribute('aria-hidden', 'true')
      canvas.style.cssText = `position:fixed;left:${cx - S / 2}px;top:${cy - S / 2}px;width:${S}px;height:${S}px;pointer-events:none;z-index:41`
      document.body.appendChild(canvas)
      const ctx = canvas.getContext('2d')
      ctx.scale(dpr, dpr)
      const parts = pts.map((p) => {
        const a = Math.random() * Math.PI * 2,
          d = 50 + Math.random() * 90
        return {
          tx: S / 2 + p.x - w / 2,
          ty: S / 2 + p.y - h / 2,
          sx: S / 2 + Math.cos(a) * d,
          sy: S / 2 + Math.sin(a) * d * 0.8 + 20,
          delay: Math.random() * 350,
          c: p.c,
        }
      })
      const DUR = 700,
        t0 = performance.now()
      const frame = (now) => {
        const t = now - t0
        ctx.clearRect(0, 0, S, S)
        let done = true
        for (const q of parts) {
          const k = Math.min(Math.max((t - q.delay) / DUR, 0), 1)
          if (k < 1) done = false
          const e = 1 - Math.pow(1 - k, 3)
          ctx.globalAlpha = Math.min(1, k * 4)
          ctx.fillStyle = q.c
          ctx.fillRect(q.sx + (q.tx - q.sx) * e - 0.6, q.sy + (q.ty - q.sy) * e - 0.6, 1.4, 1.4)
        }
        if (!done) raf = requestAnimationFrame(frame)
        else {
          onDone() // real icon fades in underneath the settled dots
          const c = canvas
          c.style.transition = 'opacity 220ms ease'
          c.style.opacity = '0'
          setTimeout(() => c.remove(), 260)
        }
      }
      raf = requestAnimationFrame(frame)
    } catch {
      onDone()
    }
  }
  img.onerror = onDone
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
  return () => {
    dead = true
    cancelAnimationFrame(raf)
    if (canvas) canvas.remove()
  }
}

// A small rocket that appears only while the Contact section is on screen and flies you back up.
function RocketTop() {
  const [show, setShow] = useState(false)
  const [forming, setForming] = useState(false)
  const btnRef = useRef(null)
  const launching = useRef(0) // the timer while a rocket is in the air, else 0
  // Each time the rocket arrives (not on launch), build it from particles.
  useEffect(() => {
    if (!show || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const stop = assemble(btnRef.current, () => setForming(false))
    return () => {
      stop()
      setForming(false)
    }
  }, [show])
  useEffect(() => {
    const el = document.getElementById('contact')
    if (!el || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      ([e]) => {
        // Hide the real icon in the same render that shows the button, so it never flashes.
        if (e.isIntersecting && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setForming(true)
        setShow(e.isIntersecting)
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      clearTimeout(launching.current)
    }
  }, [])
  return createPortal(
    <button
      type="button"
      ref={btnRef}
      className={`rocket-top${show ? ' is-on' : ''}${forming ? ' is-forming' : ''}`}
      onClick={(e) => {
        if (launching.current) return // already launching: no second rocket
        spray(e.currentTarget)
        e.currentTarget.blur() // it is about to be hidden; don't leave focus on a hidden button
        setShow(false) // the rocket has left: hide it now at once
        scrollToId('top', 0.9)
        launching.current = setTimeout(() => (launching.current = 0), 1300)
      }}
      aria-label="Back to top"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
    >
      <svg className="rocket-icon" viewBox="0 0 24 32" width="22" height="30" aria-hidden="true">
        <g className="rocket-flame">
          <path d="M9.6 21.5h4.8L12 31z" fill="#ff5a1f" />
          <path d="M10.6 21.5h2.8L12 27.5z" fill="#fff3b0" />
        </g>
        <path d="M7.6 12.5 3.6 18v3.6l4-1.9z M16.4 12.5l4 5.5v3.6l-4-1.9z" fill="#7c2d12" />
        <path
          d="M12 1.5c3 2.6 4.4 6 4.4 10v9.2H7.6V11.5c0-4 1.4-7.4 4.4-10z"
          fill="#fffdf8"
          stroke="#7c2d12"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path d="M12 1.5c1.7 1.5 2.8 3.3 3.4 5.3H8.6c.6-2 1.7-3.8 3.4-5.3z" fill="#ea580c" />
        <circle cx="12" cy="11.2" r="2.3" fill="#38bdf8" stroke="#7c2d12" strokeWidth="1" />
        <rect x="7.6" y="18" width="8.8" height="2.7" fill="#ea580c" />
      </svg>
    </button>,
    document.body,
  )
}

const ProfileLinks = () =>
  [
    ['LinkedIn', profile.links.linkedin],
    ['GitHub', profile.links.github],
  ]
    .filter(([, url]) => isRealLink(url))
    .map(([name, url]) => (
      <li key={name}>
        <a href={url} target="_blank" rel="noreferrer">
          {name} <span aria-hidden="true">↗</span>
        </a>
      </li>
    ))

// Recruiter mode's one line of contact details.
export function ContactLinks({ onCopyEmail }) {
  return (
    <ul className="contact-links">
      {profile.location && <li className="contact-location">{profile.location}</li>}
      <li>
        <a href={`mailto:${profile.email}`}>{profile.email}</a>
        <button type="button" className="chip" onClick={onCopyEmail}>
          Copy email
        </button>
      </li>
      <ProfileLinks />
    </ul>
  )
}

// The time where Tarun is, kept right while the page is open.
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
function LocalTime() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer
    const tick = () => {
      setNow(new Date())
      timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50) // on the minute
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  const time = clock.format(now).replace(/\s?([AP]M)$/, (_, half) => ` ${half.toLowerCase()}`)
  return (
    <p className="contact-time">
      It’s <time dateTime={now.toISOString()}>{time}</time> in {profile.location.split(',')[0]}, where I am.
    </p>
  )
}

export default function Contact({ onCopyEmail }) {
  return (
    <section id="contact" className="section contact" aria-labelledby="contact-title">
      <div className="contact-copy">
        <div>
          <h2 id="contact-title" className="contact-title">
            Got a <em>minute</em>?
          </h2>
          <LocalTime />
        </div>
        <div className="contact-ways">
          <p className="contact-mail">
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <button type="button" className="chip" onClick={onCopyEmail}>
              Copy
            </button>
          </p>
          <div className="contact-row">
            <a className="btn btn-primary" href={profile.resume} download="Tarun-Kullolli-Resume.pdf">
              Download resume
            </a>
            <a className="btn" href={profile.resumeWord} download="Tarun-Kullolli-Resume.docx">
              Word (.docx)
            </a>
          </div>
          <ul className="contact-links">
            <ProfileLinks />
          </ul>
        </div>
      </div>
      <RocketTop />
    </section>
  )
}
