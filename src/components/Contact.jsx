import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { profile } from '../data.js'
import { scrollToId, useNarrow } from '../hooks.js'
import { isRealLink } from '../links.js'

const SPARKS = ['#ffd27a', '#ffb340', '#ff7a10', '#fffdf8', '#7dd3fc']
const FLIGHT_MS = 760
const FOLLOW_MS = 240 // the page sets off this long after the rocket, so the rocket leads

const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// One spark out of the engine: it drops away below the rocket, spreads and fades.
function spark(x, y, i) {
  const s = document.createElement('span')
  const size = 1.5 + Math.random() * 2
  const colour = SPARKS[i % SPARKS.length]
  s.setAttribute('aria-hidden', 'true')
  s.style.cssText = `position:fixed;left:${x - size / 2}px;top:${y}px;width:${size}px;height:${8 + Math.random() * 14}px;border-radius:${size}px;pointer-events:none;z-index:39;background:${colour};box-shadow:0 0 8px ${colour}`
  document.body.appendChild(s)
  const dx = (Math.random() - 0.5) * 44
  s.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx}px, ${40 + Math.random() * 70}px) scale(0.6)`, opacity: 0 },
    ],
    { duration: 320 + Math.random() * 260, easing: 'ease-out', fill: 'forwards' },
  ).onfinish = () => s.remove()
  return s
}

// The launch: a copy of the rocket lifts off from the button and flies out past the top of the screen,
// with sparks streaming from its engine.
function launch(btn) {
  const icon = btn.querySelector('.rocket-icon')
  if (!icon) return
  const r = icon.getBoundingClientRect()
  const ship = icon.cloneNode(true)
  ship.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;overflow:visible;pointer-events:none;z-index:41`
  document.body.appendChild(ship)
  // The real one is gone from the button at once, while the button itself fades.
  icon.style.visibility = 'hidden'
  const flame = ship.querySelector('.rocket-flame')
  flame.style.transformBox = 'fill-box'
  flame.style.transformOrigin = '50% 0'
  flame.animate([{ transform: 'scaleY(1.4)' }, { transform: 'scaleY(2.4)' }], {
    duration: 90,
    direction: 'alternate',
    iterations: Infinity,
  })
  const far = r.top + r.height + 60
  const made = [ship]
  const t0 = performance.now()
  let raf = 0
  const fly = (now) => {
    const k = Math.min(1, Math.max(0, (now - t0) / FLIGHT_MS))
    const up = far * Math.pow(k, 1.9)
    ship.style.transform = `translateY(${-up}px) rotate(${Math.sin(k * 9) * 1.5}deg)`
    if (k >= 1) return ship.remove()
    for (let n = 0; n < 2; n++) made.push(spark(r.left + r.width / 2, r.bottom - up, made.length))
    raf = requestAnimationFrame(fly)
  }
  raf = requestAnimationFrame(fly)
  setTimeout(() => (icon.style.visibility = ''), 600)
  // Safety net: a tab hidden mid-flight still ends up clean.
  setTimeout(() => {
    cancelAnimationFrame(raf)
    made.forEach((n) => n.remove())
  }, 3000)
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

// A small rocket that appears only while the Contact section is on screen and flies you back up. On
// phones it waits for the footer: higher up it would stand on the contact links.
function RocketTop() {
  const [show, setShow] = useState(false)
  const [forming, setForming] = useState(false)
  const btnRef = useRef(null)
  const launching = useRef(0) // the timer while a rocket is in the air, else 0
  const narrow = useNarrow()
  // Each time the rocket arrives (not on launch), build it from particles.
  useEffect(() => {
    if (!show || stillMotion()) return undefined
    const stop = assemble(btnRef.current, () => setForming(false))
    return () => {
      stop()
      setForming(false)
    }
  }, [show])
  // Watches the footer on phones and the Contact section otherwise, again when the width crosses over.
  useEffect(() => {
    const el = narrow ? document.querySelector('.footer') : document.getElementById('contact')
    if (!el || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      ([e]) => {
        // Hide the real icon in the same render that shows the button, so it never flashes.
        if (e.isIntersecting && !stillMotion()) setForming(true)
        setShow(e.isIntersecting)
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [narrow])
  useEffect(() => () => clearTimeout(launching.current), [])
  return createPortal(
    <button
      type="button"
      ref={btnRef}
      data-cursor="launch"
      className={`rocket-top${show ? ' is-on' : ''}${forming ? ' is-forming' : ''}`}
      onClick={(e) => {
        if (launching.current) return // already launching: no second rocket
        const still = stillMotion()
        if (!still) launch(e.currentTarget)
        e.currentTarget.blur() // it is about to be hidden; don't leave focus on a hidden button
        setShow(false)
        setTimeout(() => scrollToId('top', 0.9), still ? 0 : FOLLOW_MS)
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

export default function Contact({ onCopyEmail }) {
  return (
    <section id="contact" className="section contact" aria-labelledby="contact-title">
      <h2 id="contact-title" className="contact-title">
        Let’s build something that <em>works</em>.
      </h2>
      <div className="contact-row">
        <a className="btn btn-primary btn-big" href={profile.resume} download="Tarun-Kullolli-Resume.pdf">
          Download resume
        </a>
        <a className="btn btn-big btn-line" href={profile.resumeWord} download="Tarun-Kullolli-Resume.docx">
          Word (.docx)
        </a>
      </div>
      <ContactLinks onCopyEmail={onCopyEmail} />
      <RocketTop />
    </section>
  )
}
