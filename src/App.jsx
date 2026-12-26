import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { profile } from './data.js'
import { scrollToId, useNarrow, useReducedMotion, useSmoothScroll, useStoredFlag } from './hooks.js'
import Cursor from './components/Cursor.jsx'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import Experiments from './components/Experiments.jsx'
import Acts from './components/Acts.jsx'
import SystemIndex from './components/SystemIndex.jsx'
import Contact from './components/Contact.jsx'
import RecruiterView from './components/RecruiterView.jsx'
import PrintResume from './components/PrintResume.jsx'
const CommandPalette = lazy(() => import('./components/CommandPalette.jsx'))
const Tour = lazy(() => import('./components/Tour.jsx'))
import { openingSeen } from './opening/state.js'
import { applyTheme, availableThemes, recruiterTheme, setTheme, storedTheme } from './theme.js'
import { recruiterFromSearch } from './urlFlags.js'
import { SECTIONS } from './chat/commands.js'

const TOAST_FADE_MS = 150 // .toast in styles.css
const forceRecruiter = recruiterFromSearch(window.location.search)

export default function App() {
  const [recruiter, setRecruiter] = useStoredFlag('recruiter-mode', forceRecruiter)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [touring, setTouring] = useState(false)
  const [toast, setToast] = useState(null) // { text, leaving }
  const [printing, setPrinting] = useState(false)
  const toastTimer = useRef()
  const scrollTimer = useRef()
  useEffect(() => () => clearTimeout(scrollTimer.current), [])
  const narrow = useNarrow()
  useSmoothScroll(!useReducedMotion())

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Printing (Ctrl+P, the recruiter view's button or the command menu) prints a conventional
  // résumé (PrintResume), mounted only for the print so the page itself stays as it was.
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true))
    const after = () => setPrinting(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])

  const notify = useCallback((msg) => {
    clearTimeout(toastTimer.current)
    setToast({ text: msg })
    toastTimer.current = setTimeout(() => {
      setToast({ text: msg, leaving: true })
      toastTimer.current = setTimeout(() => setToast(null), TOAST_FADE_MS)
    }, 2400)
  }, [])

  // Leaving recruiter mode goes straight to the page, not through the opening.
  useEffect(() => {
    if (recruiter) openingSeen()
  }, [recruiter])

  // Time-of-day themes (Kairo's alarm): recruiter mode stays on the plain Night colours, except
  // that a chosen light theme (Day) carries over.
  // `narrow` is a dependency because the light Day theme is for phones only: widening the
  // window puts Night back, narrowing it again restores Day.
  useEffect(() => {
    applyTheme(recruiter ? recruiterTheme() : storedTheme())
  }, [recruiter, narrow])
  useEffect(() => {
    const onTheme = (e) => notify(`Time of day: ${e.detail.name}`)
    window.addEventListener('theme-change', onTheme)
    return () => window.removeEventListener('theme-change', onTheme)
  }, [notify])

  const copyEmail = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      notify('Email copied to clipboard')
    } catch {
      notify(profile.email)
    }
  }, [notify])

  // Sections only exist on the full site, so leave recruiter mode before scrolling.
  const goTo = useCallback(
    (id) => {
      setRecruiter(false)
      clearTimeout(scrollTimer.current) // a second jump replaces the first
      scrollTimer.current = setTimeout(() => scrollToId(id), 60)
    },
    [setRecruiter],
  )

  const startTour = useCallback(() => {
    setRecruiter(false)
    setTouring(true)
  }, [setRecruiter])

  // Kairo's chat can start the tour (see engine.js).
  useEffect(() => {
    window.addEventListener('start-tour', startTour)
    return () => window.removeEventListener('start-tour', startTour)
  }, [startTour])

  // Kairo's chat acts on the page when asked (src/chat/commands.js). Case studies are opened by
  // Experiments.jsx, which only exists on the full site: from recruiter mode, switch back and ask again.
  // Recruiter mode read through a ref: switching it must not tear down the listener (and its timer)
  // in the middle of a request.
  const recruiterRef = useRef(recruiter)
  useEffect(() => {
    recruiterRef.current = recruiter
  }, [recruiter])
  const askAgain = useRef()
  useEffect(() => () => clearTimeout(askAgain.current), [])
  useEffect(() => {
    const onDo = ({ detail: c }) => {
      if (c.do === 'tour') startTour()
      else if (c.do === 'recruiter') setRecruiter(true)
      else if (c.do === 'email') copyEmail()
      else if (c.do === 'section') goTo(SECTIONS[c.arg])
      else if (c.do === 'theme') {
        setTheme(c.arg)
        setRecruiter(false)
      } else if (recruiterRef.current) {
        setRecruiter(false)
        askAgain.current = setTimeout(() => window.dispatchEvent(new CustomEvent('kairo-do', { detail: c })), 80)
      }
    }
    window.addEventListener('kairo-do', onDo)
    return () => window.removeEventListener('kairo-do', onDo)
  }, [startTour, setRecruiter, copyEmail, goTo])

  const actions = useMemo(
    () => [
      { id: 'experiments', label: 'Go to Work', hint: 'Projects', run: () => goTo('experiments') },
      { id: 'acts', label: 'Go to Career', hint: 'Experience', run: () => goTo('acts') },
      { id: 'system', label: 'Go to Skills', hint: 'Education, certifications', run: () => goTo('system') },
      { id: 'contact', label: 'Go to Contact', hint: 'Reach out', run: () => goTo('contact') },
      {
        id: 'resume',
        label: 'Download resume',
        hint: 'PDF',
        run: () => window.open(profile.resume, '_blank', 'noopener,noreferrer'),
      },
      {
        id: 'resume-word',
        label: 'Download resume (Word)',
        hint: '.docx',
        run: () => window.open(profile.resumeWord, '_blank', 'noopener,noreferrer'),
      },
      { id: 'print', label: 'Print resume page', hint: 'Save as PDF', run: () => window.print() },
      { id: 'email', label: 'Copy email address', hint: profile.email, run: copyEmail },
      { id: 'tour', label: 'Take the tour', hint: '60 seconds', run: startTour },
      {
        id: 'mode',
        label: recruiter ? 'Switch to full site' : 'Switch to recruiter mode',
        hint: 'View',
        run: () => setRecruiter((r) => !r),
      },
      // Time-of-day colours (also picked by clicking Kairo); leaves recruiter mode, which stays plain.
      ...availableThemes().map((t) => ({
        id: `theme-${t.id}`,
        label: `Colours: ${t.name}`,
        hint: 'Time of day',
        run: () => {
          setTheme(t.id)
          setRecruiter(false)
        },
      })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `narrow` re-reads availableThemes()
    [goTo, copyEmail, startTour, recruiter, setRecruiter, narrow],
  )

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Cursor />
      <Nav recruiter={recruiter} onToggleRecruiter={() => setRecruiter((r) => !r)} onTour={startTour} />
      <main id="main">
        {recruiter ? (
          <RecruiterView onCopyEmail={copyEmail} />
        ) : (
          <>
            <Hero onTour={startTour} />
            <Experiments />
            <Acts />
            <SystemIndex />
            <Contact onCopyEmail={copyEmail} />
          </>
        )}
      </main>
      {printing && (
        <div className="print-sheet">
          <PrintResume />
        </div>
      )}
      <footer className="footer">
        <span>© 2026 {profile.name}</span>
      </footer>

      <Suspense fallback={null}>
        {touring && !recruiter && <Tour onEnd={() => setTouring(false)} />}
        {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} actions={actions} />}
      </Suspense>
      <div className="toast" role="status" aria-live="polite">
        {toast && <span className={toast.leaving ? 'is-leaving' : undefined}>{toast.text}</span>}
      </div>
    </>
  )
}
