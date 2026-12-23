import { stationDone } from '../../hooks.js'
import { approach, clamp01, smoothstep } from '../../math.js'
import { MAX_CARDS, MAX_PANELS } from './shaders.js'

// The particles leave a section once its bottom edge is this far down the screen, so it dissolves as
// it scrolls away and not while it is being read…
const LEAVE_AT = 0.3
// …and each flight lasts at least this many screens of scrolling.
const MIN_FLIGHT = 0.25

// A card is complete when its centre is this far down the screen: near the middle, where people look.
const BUILD_AT = 0.6
// Links to Work stop with the section this far from the top, and must find its cards complete…
const LANDING = 80
// …unless a card is still lower than this, near the bottom of a short screen.
const BUILD_LOW = 0.75

// How much of an element is still shown while its particles leave for the next section (keep in step with
// pre2, keep2 and keep3 in the shader). On a tall screen the next section can begin before this one has
// been read, so it also stays until its bottom edge (`rect`) nears LEAVE_AT.
const stay = (next, rect, height) =>
  Math.max(1 - smoothstep(0, 0.05, next), smoothstep(LEAVE_AT, LEAVE_AT + 0.1, rect.bottom / height))

const all = (selector, max) => [...document.querySelectorAll(selector)].slice(0, max)
const rectOf = (el) => el.getBoundingClientRect()

// The scroll journey of the name's particles: into the project cards, along the timeline, round the
// skill panels, and into the Contact heading and its buttons. update() runs every frame: it measures
// where those are, tells the shader, and fades each real element in as its particles land.
export function createJourney() {
  const travel = new Array(MAX_CARDS).fill(0) // each card's own leg
  const progress = { timeline: 0, skills: 0, contact: 0 } // the later legs
  // After a jump (hooks.js jumpTo), or when the page opens partway down, everything is put in place at
  // once, not flown there.
  let jumped = window.scrollY > window.innerHeight / 2
  const onJump = () => (jumped = true)
  window.addEventListener('page-jump', onJump)

  return {
    dispose: () => window.removeEventListener('page-jump', onJump),
    // `later` collects the style changes: writing one and then measuring makes the browser redo the
    // page layout each time, so everything is measured first and written at the end of the frame.
    update(u, { on, waiting, dt, canvas: c, viewport, later }) {
      const scroll = window.scrollY
      const snap = jumped
      if (!waiting) jumped = false
      const w = (px) => (px / c.width) * viewport.width
      const h = (px) => (px / c.height) * viewport.height
      const x = (px) => ((px - c.left) / c.width - 0.5) * viewport.width
      const y = (py) => -((py - c.top) / c.height - 0.5) * viewport.height
      const setBox = (v, r) => v.set(x(r.left + r.width / 2), y(r.top + r.height / 2), w(r.width), h(r.height))
      const leaves = (r) => scroll + r.bottom - c.height * LEAVE_AT
      // Progress of one leg at this scroll position. The section it leaves must be complete first.
      const leg = (doneAt, leaveAt, arriveAt) => {
        const from = Math.max(doneAt, Math.min(leaveAt, arriveAt - c.height * MIN_FLIGHT))
        return arriveAt > from + 1 ? clamp01((scroll - from) / (arriveAt - from)) : scroll >= arriveAt ? 1 : 0
      }
      // Momentum: the particles ease toward the scroll position instead of tracking it rigidly.
      const follow = (cur, goal, speed) => {
        if (snap) return goal
        const next = approach(cur, goal, dt, speed)
        return Math.abs(goal - next) < 0.0005 ? goal : next
      }
      const setVar = (el, name, value) => {
        if (el.style.getPropertyValue(name) === value) return
        later.push(() => (value ? el.style.setProperty(name, value) : el.style.removeProperty(name)))
      }

      // ── The cards.
      const cards = all('#experiments .holo-card', MAX_CARDS)
      const cardRects = cards.map((el) => rectOf(el.querySelector('.holo') || el))
      // Under an open case study the cards cannot be seen, but closing it shows them at once.
      const covered = cards[0]?.parentElement.inert
      const landing = cards.length ? rectOf(document.getElementById('experiments')).top - LANDING : 0
      let cardsDone = 0
      let cardsLeave = 0
      cardRects.forEach((r, i) => {
        const card = cards[i]
        const centre = r.top + r.height / 2
        const remaining = Math.min(centre - c.height * BUILD_AT, Math.max(landing, centre - c.height * BUILD_LOW))
        cardsDone = Math.max(cardsDone, scroll + remaining)
        cardsLeave = Math.max(cardsLeave, leaves(r))
        // Where the tour stops: the first card for the section, and each card for itself.
        if (i === 0) stationDone.experiments = scroll + remaining
        if (card.id) stationDone[card.id] = scroll + remaining

        const goal = on ? Math.min(1, scroll / Math.max(1, scroll + Math.max(0, remaining))) : 0
        travel[i] = follow(travel[i], goal, 8)
        u.uTravel.value[i] = travel[i]
        u.uLate.value[i] = r.top > cardRects[0].top + cardRects[0].height / 2 ? 1 : 0 // below the first row
        setBox(u.uRects.value[i], r)

        // During the intro (`waiting`) they stay hidden until its particles are free.
        let shown = waiting && !snap ? 0 : 1
        if (on) shown = smoothstep(0.65, 0.97, travel[i]) * stay(progress.timeline, r, c.height)
        if (covered) shown = 1
        const opacity = String(+shown.toFixed(3))
        const filter = shown >= 1 ? 'none' : `blur(${+((1 - shown) * 8).toFixed(1)}px)`
        if (card.style.opacity !== opacity || card.style.filter !== filter)
          later.push(() => Object.assign(card.style, { opacity, filter }))
      })
      u.uCount.value = on ? cards.length : 0
      const moving = on && cards.length > 0

      // ── The timeline: a line with a dot per act, along the top on a wide screen and down the left
      // on a phone, plus the outline of each act's panel.
      const timeline = document.querySelector('#acts .acts')
      let actRects = []
      let goal = 0
      let timelineDone = 0
      let timelineLeave = 0
      if (timeline && cards.length) {
        const line = rectOf(timeline)
        const acts = [...timeline.children].slice(0, 4)
        const rects = acts.map(rectOf)
        actRects = rects
        const vertical = rects.length > 1 && Math.abs(rects[1].left - rects[0].left) < 2
        if (vertical) u.uLine.value.set(x(line.left), y(line.top), x(line.left), y(line.bottom))
        else u.uLine.value.set(x(line.left), y(line.top), x(line.right), y(line.top))
        acts.forEach((act, i) => {
          const r = rects[i]
          // The dot's centre, matching .act::before (9px, 28px in from the card's edge on a wide screen).
          if (vertical) u.uDots.value[i].set(x(line.left), y(r.top + 8.5))
          else u.uDots.value[i].set(x(r.left + 32.5), y(line.top - 0.5))
          const panel = rectOf(act.querySelector('.act-panel') || act)
          timelineLeave = Math.max(timelineLeave, leaves(panel))
          setBox(u.uActs.value[i], panel)
        })
        u.uDotCount.value = acts.length
        u.uDotR.value = h(7)
        timelineDone = scroll + line.top + (vertical ? Math.min(line.height, c.height * 0.5) / 2 : 0) - c.height * 0.6
        stationDone.acts = timelineDone
        if (on) goal = leg(cardsDone, cardsLeave, timelineDone)
      }
      // Slower than the cards: by now the visitor is reading.
      progress.timeline = follow(progress.timeline, goal, 3.5)
      u.uTl.value = progress.timeline
      if (timeline) {
        const lineOut = actRects.length ? stay(progress.skills, actRects.at(-1), c.height) : 1
        setVar(timeline, '--tl', moving ? (smoothstep(0.85, 1, progress.timeline) * lineOut).toFixed(3) : '')
        const { x: x0, y: y0, z: x1, w: y1 } = u.uLine.value
        const length = Math.hypot(x1 - x0, y1 - y0) || 1
        ;[...timeline.children].forEach((act, i) => {
          let shown = ''
          if (moving && i < 4) {
            // An act appears once the last particle for it has landed (f2 in the shader).
            const dot = u.uDots.value[i]
            const along = Math.min(1, Math.hypot(dot.x - x0, dot.y - y0) / length)
            const from = Math.min(0.85, 0.65 + 0.3 * along)
            const out = stay(progress.skills, actRects[i], c.height)
            shown = (smoothstep(from, Math.min(1, from + 0.15), progress.timeline) * out).toFixed(3)
          }
          setVar(act, '--reveal', shown)
        })
      }

      // ── The skill panels, traced one after another. Each gets particles in proportion to its outline.
      const panels = all('#system .panel', MAX_PANELS)
      const panelRects = panels.map(rectOf)
      goal = 0
      let skillsDone = 0
      let skillsLeave = 0
      if (panels.length && timeline && cards.length) {
        const rects = panelRects
        const outline = rects.map((r) => 2 * (r.width + r.height))
        const total = outline.reduce((a, b) => a + b, 0) || 1
        let share = 0
        rects.forEach((r, i) => {
          setBox(u.uSk.value[i], r)
          share += outline[i] / total
          u.uSkCum.value[i] = share
        })
        skillsLeave = Math.max(...rects.map(leaves))
        skillsDone = scroll + rects[0].top + Math.min(rects[0].height, c.height * 0.3) - c.height * 0.6
        stationDone.system = skillsDone
        if (on) goal = leg(timelineDone, timelineLeave, skillsDone)
      }
      u.uSkCount.value = moving ? panels.length : 0
      progress.skills = follow(progress.skills, goal, 3.5)
      u.uSkT.value = progress.skills
      panels.forEach((panel, i) => {
        // Like the acts, once its outline is traced (f3 in the shader).
        const from = Math.min(0.85, 0.5 + (0.4 * i) / panels.length)
        const shown =
          smoothstep(from, Math.min(1, from + 0.15), progress.skills) * stay(progress.contact, panelRects[i], c.height)
        setVar(panel, '--reveal', moving ? shown.toFixed(3) : '')
      })

      // ── The finale: the coloured word in the Contact heading, then the first two buttons.
      const word = document.querySelector('.contact-title em')
      const buttons = all('#contact .contact-row .btn', 2)
      goal = 0
      if (word && panels.length && cards.length) {
        const r = rectOf(word)
        u.uWord.value.set(x(r.left), y(r.top), w(r.width), h(r.height))
        buttons.forEach((b, i) => setBox(u.uBtn.value[i], rectOf(b)))
        // Contact is last and may never scroll that high, so it also counts as reached at the bottom.
        const bottom = document.documentElement.scrollHeight - window.innerHeight
        const contactDone = Math.min(scroll + r.top + r.height / 2 - c.height * 0.55, bottom - 2)
        stationDone.contact = contactDone
        if (on) goal = leg(skillsDone, skillsLeave, contactDone)
      }
      if (!moving || !word) u.uWord.value.z = 0
      u.uBtnCount.value = moving ? buttons.length : 0
      progress.contact = follow(progress.contact, goal, 3.5)
      u.uCt.value = progress.contact
      // f4 in the shader.
      const land = (el, from) =>
        setVar(el, '--reveal', moving ? smoothstep(from, from + 0.15, progress.contact).toFixed(3) : '')
      if (word) land(word, 0.62)
      buttons.forEach((b) => land(b, 0.82))
    },
  }
}

// Takes back every style the journey wrote.
export function clearJourney() {
  document.querySelectorAll('#experiments .holo-card').forEach((el) => {
    el.style.opacity = ''
    el.style.filter = ''
  })
  document.querySelector('#acts .acts')?.style.removeProperty('--tl')
  document
    .querySelectorAll('#acts .act, #system .panel, .contact-title em, #contact .contact-row .btn')
    .forEach((el) => el.style.removeProperty('--reveal'))
}
