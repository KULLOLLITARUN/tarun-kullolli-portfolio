import { useEffect, useRef, useState } from 'react'
import { profile } from '../data.js'

const LINKS = [
  ['#experiments', 'Work'],
  ['#acts', 'Career'],
  ['#system', 'Skills'],
  ['#contact', 'Contact'],
]

const AWAY_PX = 24 // scrolled this far one way before the bar hides or returns

function Switch({ recruiter, onToggle, className = '', children }) {
  return (
    <button
      type="button"
      className={`chip switch ${className}`}
      role="switch"
      data-cursor="mode"
      aria-checked={recruiter}
      onClick={onToggle}
    >
      <span className="switch-track" aria-hidden="true">
        <span className="switch-dot" />
      </span>
      {children}
    </button>
  )
}

export default function Nav({ recruiter, onToggleRecruiter, onTour }) {
  // The menu sheet for screens too narrow for the section links (the burger button).
  const [open, setOpen] = useState(false)
  const header = useRef(null)
  const burger = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      burger.current?.focus()
    }
    const onDown = (e) => !header.current?.contains(e.target) && setOpen(false)
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  // The burger disappears at the desktop width; close the sheet so it is not still open if the window narrows again.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1025px)')
    const onChange = () => mq.matches && setOpen(false)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const close = () => setOpen(false)

  // The bar is clear, so the stars run to the edge, until the page's own text moves under it: then a soft
  // fade keeps the links readable. It shows the name once the big one has scrolled away. Scrolling down slides the bar
  // out of the way; scrolling up brings it back.
  const [atTop, setAtTop] = useState(() => window.scrollY < 8)
  const [bigName, setBigName] = useState(!recruiter)
  const [away, setAway] = useState(false)
  useEffect(() => {
    let turn = window.scrollY // where the scrolling last changed direction
    let last = turn
    let down = false
    const onScroll = () => {
      const y = window.scrollY
      if (y !== last && y > last !== down) {
        down = y > last
        turn = last
      }
      last = y
      // A few pixels of wobble are not a decision to scroll.
      if (y < header.current.offsetHeight) setAway(false)
      else if (Math.abs(y - turn) > AWAY_PX) setAway(down)
      const name = document.querySelector('.hero-name')?.getBoundingClientRect()
      const bar = header.current.offsetHeight
      setAtTop(name ? name.top > bar : y < 8)
      setBigName(!!name && name.bottom > bar)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [recruiter])

  // Highlight the link of the section that crosses a band near the middle of the screen.
  const [active, setActive] = useState('')
  useEffect(() => {
    if (recruiter || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(`#${e.target.id}`)
          else setActive((a) => (a === `#${e.target.id}` ? '' : a))
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    LINKS.forEach(([href]) => {
      const el = document.querySelector(href)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [recruiter])

  return (
    <header
      className={`nav${atTop ? ' is-top' : ''}${bigName ? ' has-big-name' : ''}${away && !open ? ' is-away' : ''}`}
      ref={header}
    >
      {!recruiter && (
        <nav aria-label="Sections" className="nav-links">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} data-cursor="section" aria-current={active === href ? 'location' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      )}

      <a href="#top" className="wordmark">
        Tarun Kullolli<span className="sr-only">, back to top</span>
      </a>

      <div className="nav-actions">
        <Switch recruiter={recruiter} onToggle={onToggleRecruiter} className="nav-switch">
          {/* One flex item, so the words get a normal space instead of the chip's flex gap as well. */}
          <span>
            <span className="nav-label-xs">Recruiter</span>
            <span className="hide-sm">&nbsp;mode</span>
          </span>
        </Switch>
        <a className="chip chip-primary" href={profile.resume} download="Tarun-Kullolli-Resume.pdf">
          Resume
        </a>
        <button
          ref={burger}
          type="button"
          className="icon-btn nav-burger"
          aria-label="Menu"
          aria-expanded={open}
          aria-controls={open ? 'nav-sheet' : undefined}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={`burger-bars${open ? ' is-open' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div id="nav-sheet" className="nav-sheet">
          {!recruiter && (
            <nav aria-label="Sections">
              {LINKS.map(([href, label]) => (
                <a key={href} href={href} onClick={close}>
                  {label}
                </a>
              ))}
              <button
                type="button"
                className="sheet-tour"
                onClick={() => {
                  close()
                  onTour()
                }}
              >
                Take the 60-second tour
              </button>
            </nav>
          )}
          <Switch recruiter={recruiter} onToggle={onToggleRecruiter} className="sheet-switch">
            Recruiter mode
          </Switch>
        </div>
      )}
    </header>
  )
}
