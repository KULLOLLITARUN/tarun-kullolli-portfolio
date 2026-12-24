import { faceState } from '../../chat/faceState.js'
import { IDLE, moodForHour } from '../../kairoMoods.js'
import { footTap, jumpPose, springStep, tickWobble, waveRaise } from '../../kairoMotion.js'
import { approach, easeInOutCubic, rnd } from '../../math.js'
import { partsOf, r2, r3 } from './parts.js'
import { arcPose, armPath, DIAL, EYES, handTransform, legPath, LEGS, mixPose, POSE } from './poses.js'

const SLEEP_MS = 30000 // without any input
const WAVE_MS = 2200
const COOL_MS = 20000 // a bad mood eases one level after this long without another miss

// A one-off move of `ms`. progress() is 0…1 while it runs (negative before a delayed start), and null
// once it is over.
function move(ms) {
  let from = -1
  return {
    start: (at) => (from = at),
    get running() {
      return from >= 0
    },
    progress(now) {
      if (from < 0) return null
      const k = (now - from) / ms
      if (k < 1) return k
      from = -1
      return null
    },
  }
}

// Brings the drawing (KairoArt.jsx) to life. The eyes follow the pointer and the scrolling, it blinks,
// waves, nods off after a while, and shows what the chat is doing (faceState): thinking, talking, or
// losing patience with off-topic questions. The clock hands show the visitor's own time.
export function animateKairo(svg, { visible, reduce }) {
  const { part, set } = partsOf(svg)
  const born = performance.now()

  // What the visitor is doing.
  let pointer = null
  let lastInput = born
  let lastScrollY = window.scrollY
  let glanceUntil = 0
  const target = { el: null, until: 0 } // an element Kairo was asked to look at

  // Eased 0…1.
  let sleep = 0
  let think = 0
  let talk = 0
  let onHip = 0 // the right hand (annoyed)
  let [yawn, stretch, wrist] = [0, 0, 0] // the time-of-day bits
  const mood = [0, 0, 0, 0] // calm, confused, annoyed, grumpy

  const blink = move(160)
  const wave = move(WAVE_MS)
  const ring = move(900)
  const nod = move(700)
  const hop = move(600)
  const arrive = move(700)
  const shift = move(1300) // onto the other leg
  const tap = move(1500) // the foot
  if (visible && !reduce) wave.start(born + 900)
  if (visible && !reduce) arrive.start(born + 700)

  let nextBlink = born + 2500
  let nextFlick = born + 1500
  let nextWave = born + 20000
  let nextShift = born + 5000
  let nextTap = born + 16000
  let weight = -1 // which leg he stands on: -1 the left one on screen, 1 the right one
  let lean = 0 // the body follows the eyes, a little later (-1…1)
  const idle = { kind: null, from: -1, next: born + 20000, v: 0 }
  const eye = { x: 0, y: 0 }
  const flick = { x: 0, y: 0 }
  let wasTalking = false
  let seenRelief = faceState.relief
  let spin = 0 // extra turns of the hands while thinking (degrees of the minute hand)
  let lastSec = -1
  let tickAt = -1e9
  // Loose parts lag behind the body.
  let prevBob = null
  let prevSpeed = 0
  let bells = { x: 0, v: 0 }
  let knob = { x: 0, v: 0 }

  const rest = (now, dt, busy) => {
    if (busy) lastInput = now
    const drowsy = now - lastInput > SLEEP_MS
    sleep = approach(sleep, drowsy ? 1 : 0, dt, drowsy ? 1.5 : 8) // slow to nod off, quick to wake
    if (faceState.mood > 0 && now - faceState.moodAt > COOL_MS) {
      faceState.mood -= 1
      faceState.moodAt = now
    }
    mood.forEach((w, i) => (mood[i] = approach(w, faceState.mood === i ? 1 : 0, dt, 6)))
    onHip = approach(onHip, faceState.mood >= 2 ? 1 : 0, dt, 5)
    think = approach(think, faceState.thinking ? 1 : 0, dt, 8)
  }

  // Now and then a bit that fits the hour (kairoMoods.js), only while nothing else is going on.
  const idleBit = (now, dt, busy) => {
    const calm = visible && !reduce && !busy && faceState.mood === 0 && sleep < 0.1 && !wave.running
    if (idle.from < 0 && calm && now > idle.next) {
      idle.kind = moodForHour(new Date().getHours())
      if (idle.kind) idle.from = now
      idle.next = now + (idle.kind ? IDLE[idle.kind].every * (0.75 + Math.random() * 0.5) : 60000)
    }
    let strength = 0
    if (idle.from >= 0) {
      const k = (now - idle.from) / IDLE[idle.kind].dur
      if (k >= 1 || !calm) idle.from = -1
      else strength = Math.sin(k * Math.PI) ** 0.7
    }
    idle.v = approach(idle.v, strength, dt, 10)
    yawn = idle.kind === 'late' ? idle.v : 0
    stretch = idle.kind === 'morning' ? idle.v : 0
    wrist = idle.kind === 'lunch' ? idle.v : 0
  }

  // Where the eyes point, -1…1 on each axis.
  const toward = (x, y) => {
    const box = svg.getBoundingClientRect()
    const dx = x - (box.left + box.width * 0.5)
    const dy = y - (box.top + box.height * 0.38)
    const len = Math.hypot(dx, dy) || 1
    const k = Math.min(1, len / 220)
    return [(dx / len) * k, (dy / len) * k]
  }
  const gaze = (now, t) => {
    if (faceState.thinking) return [0.5, -0.9]
    if (faceState.talking) return [Math.sin(t * 2.6) * 0.7, 0.35] // reading along
    if (target.el?.isConnected && now < target.until) {
      const b = target.el.getBoundingClientRect()
      return toward(b.left + b.width / 2, b.top + b.height / 2)
    }
    if (now < glanceUntil) return [-0.25, 1] // down, after the particles
    if (wrist > 0.05) return [-0.6, 0.9]
    if (sleep > 0.5) return [0, 0.4]
    if (pointer) return toward(pointer.x, pointer.y)
    return [Math.sin(t * 0.5) * 0.4, Math.sin(t * 0.37) * 0.2]
  }

  const eyes = (now, dt, t) => {
    let [x, y] = gaze(now, t)
    // They never sit perfectly still: every second or two they flick a little off target.
    if (now > nextFlick) {
      flick.x = (Math.random() - 0.5) * 0.3
      flick.y = (Math.random() - 0.5) * 0.2
      nextFlick = now + 700 + Math.random() * 2000
    }
    if (!reduce && !faceState.thinking && !faceState.talking && sleep < 0.5) {
      x += flick.x
      y += flick.y
    }
    eye.x = approach(eye.x, x, dt, 12)
    eye.y = approach(eye.y, y, dt, 12)

    let lid = 1
    if (!blink.running && now > nextBlink) blink.start(now)
    if (blink.running) {
      const k = blink.progress(now)
      if (k === null) nextBlink = now + (Math.random() < 0.2 ? 120 : 2500 + Math.random() * 3500)
      else lid = 1 - Math.sin(k * Math.PI) * 0.92
    }
    // Dozing closes them; a grumpy glare narrows them.
    lid = Math.min(lid, 1 - sleep * 0.92, 1 - mood[3] * 0.3, 1 - yawn * 0.7, 1 - stretch * 0.6)
    EYES.forEach((e, i) => {
      set(part[`eye${i}`], 'transform', `translate(${e.x} ${e.y}) scale(1 ${r3(lid)}) translate(${-e.x} ${-e.y})`)
      set(part[`pupil${i}`], 'transform', `translate(${r2(eye.x * 8)} ${r2(eye.y * 11)})`)
    })
  }

  // Little shapes round the head. While the group is hidden its children are left alone.
  const showGroup = (group, opacity, pose) => {
    const o = opacity.toFixed(2)
    set(group, 'opacity', o)
    if (o !== '0.00') [...group.children].forEach(pose)
  }

  const face = (dt, t) => {
    const [, confused, annoyed, grumpy] = mood
    // Brows, [lift, tilt]: thinking raises one, confusion tilts them, a bad mood pulls them into a V.
    const left = [-3 * think + 2 * confused + 3 * annoyed + 6 * grumpy, 8 * confused + 12 * annoyed + 24 * grumpy]
    const right = [
      -11 * think - 9 * confused + 3 * annoyed + 6 * grumpy,
      -6 * think - 4 * confused - 12 * annoyed - 24 * grumpy,
    ]
    set(part.brow0, 'transform', `translate(0 ${r2(left[0])}) rotate(${r2(left[1])} 128 116)`)
    set(part.brow1, 'transform', `translate(0 ${r2(right[0])}) rotate(${r2(right[1])} 192 116)`)
    for (const cheek of [part.cheek0, part.cheek1]) {
      set(cheek, 'opacity', (0.45 + 0.45 * grumpy).toFixed(2))
      set(cheek, 'rx', (11 + 4 * grumpy).toFixed(1))
    }
    set(part.anger, 'opacity', (0.2 * grumpy * (0.85 + 0.15 * Math.sin(t * 6))).toFixed(3))

    // Mouth: a smile that sours into a frown, a "hmm" while thinking, open while talking or yawning.
    talk = faceState.talking
      ? Math.max(0.15, 0.55 + 0.45 * Math.sin(t * 15) * Math.sin(t * 4.7))
      : approach(talk, 0, dt, 12)
    talk = Math.max(talk, yawn * 0.9, stretch * 0.5)
    const open = talk > 0.05
    set(part.mouth, 'transform', `translate(160 203) scale(1 ${r3(talk)}) translate(-160 -203)`)
    set(part.mouth, 'opacity', open ? 1 : 0)
    const corner = r2(203 + 3 * (annoyed + grumpy))
    set(part.smile, 'd', `M134,${corner} Q160,${r2(226 - 12 * confused - 32 * annoyed - 40 * grumpy)} 186,${corner}`)
    set(part.smile, 'opacity', open ? 0 : (1 - think).toFixed(2))
    set(part.hmm, 'opacity', open ? 0 : think.toFixed(2))

    showGroup(part.dots, think, (c, i) => {
      const pulse = reduce ? 1 : Math.max(0, Math.sin(t * 4 - i * 0.9))
      set(c, 'opacity', (0.35 + 0.65 * pulse).toFixed(2))
    })
    const size = confused * (1 + (reduce ? 0 : 0.08 * Math.sin(t * 4)))
    set(part.question, 'opacity', confused.toFixed(2))
    set(part.question, 'transform', `translate(254 70) scale(${size.toFixed(3)})`)
    showGroup(part.steam, grumpy, (c, i) => {
      const side = i < 3 ? -1 : 1
      const k = reduce ? 0.4 : (t * 0.9 + (i % 3) / 3) % 1
      set(c, 'cx', (160 + side * 74 + side * k * 26).toFixed(1))
      set(c, 'cy', (62 - k * 44).toFixed(1))
      set(c, 'r', (4 + k * 8).toFixed(1))
      set(c, 'opacity', (Math.sin(k * Math.PI) * 0.8).toFixed(2))
    })
    showGroup(part.zzz, sleep, (z, i) => {
      const k = reduce ? 0.3 + i * 0.25 : (t * 0.45 + i / 3) % 1
      set(z, 'transform', `translate(${r2(232 + k * 26 + i * 4)} ${r2(84 - k * 60)}) scale(${r3(0.6 + k * 0.7)})`)
      set(z, 'opacity', Math.sin(k * Math.PI).toFixed(2))
    })
  }

  // Everything that lifts the body: a nod after an answer, and hops (relief after a bad mood, a cue
  // or tour step, landing in the hero).
  const jumps = (now) => {
    if (wasTalking && !faceState.talking && !reduce) nod.start(now)
    wasTalking = faceState.talking
    const n = nod.progress(now)
    const lift = n === null ? 0 : Math.sin(n * Math.PI * 2) ** 2 * (1 - n) * 7

    let y = 0
    let squash = 1
    const jump = (k, h) => {
      const p = jumpPose(k, h)
      y += p.y
      squash *= p.sy
    }
    if (faceState.relief !== seenRelief) {
      seenRelief = faceState.relief
      if (!reduce) wave.start(now)
    }
    if (faceState.relief && !reduce) jump((now - faceState.relief) / 700, 16)
    jump(hop.progress(now), 10)
    jump(arrive.progress(now), 14)
    return { lift, y, squash }
  }

  // The alarm: the hammer rattles between the bells, the body shakes and ring marks flash. A grumpy
  // Kairo rattles it in short bursts.
  const alarm = (now, t) => {
    const k = ring.progress(now)
    const loud = k === null || reduce ? 0 : 1 - k * k
    const phase = t % 3
    const burst = reduce || phase > 0.35 ? 0 : Math.sin((phase / 0.35) * Math.PI) * 0.7 * mood[3]
    set(part.rings, 'opacity', (loud > 0 ? (0.5 + 0.5 * Math.sin(t * 50)) * loud : 0).toFixed(2))
    return Math.max(loud, burst)
  }

  // Standing: every so often the weight goes onto the other leg, and while nothing happens a foot taps.
  const standing = (now, dt, waved) => {
    const calm = !reduce && sleep < 0.1 && faceState.mood === 0 && waved === 0
    if (calm && !shift.running && now > nextShift) {
      shift.start(now)
      nextShift = now + rnd(6000, 10000)
    }
    let w = weight
    if (shift.running) {
      const k = shift.progress(now)
      if (k === null) w = weight = -weight
      else w = weight * (1 - 2 * easeInOutCubic(k))
    }
    if (calm && visible && !shift.running && !faceState.thinking && !faceState.talking && now > nextTap) {
      tap.start(now)
      nextTap = now + rnd(22000, 36000)
    }
    lean = approach(lean, reduce ? 0 : eye.x * (1 - sleep), dt, 2.5)
    return { w, tapped: footTap(tap.progress(now)) }
  }

  // On arrival and every so often; never while dozing or with a hand on the hip.
  const waving = (now) => {
    if (sleep > 0.1 || faceState.mood >= 2) nextWave = now + 4000
    if (visible && !reduce && !wave.running && now > nextWave) {
      wave.start(now)
      nextWave = now + rnd(20000, 30000)
    }
    return waveRaise(wave.progress(now))
  }

  const poseArm = (name, raw) => {
    const p = raw.map(r2)
    const d = armPath(p)
    set(part[`${name}Ink`], 'd', d)
    set(part[`${name}Core`], 'd', d)
    set(part[`${name}Hand`], 'transform', handTransform(p))
  }
  const arms = (t, waved, tilt) => {
    // Right: it hangs loose, straight down however the body leans. A wave comes from the elbow: the hand
    // goes over and back, and the upper arm hardly moves.
    const raised = Math.max(waved, stretch)
    const right = mixPose(arcPose(POSE.rightRest, POSE.rightOut, POSE.rightUp, raised), POSE.rightHip, onHip)
    const side = waved * (1 - onHip) * Math.sin(t * 11)
    for (const [i, by] of [
      [4, 5],
      [6, 16],
      [8, 19],
      [10, 20],
    ])
      right[i] += side * by
    const hang = (1 - raised) * (1 - onHip)
    const idle = reduce ? 0 : Math.sin(t * 1.3) * 2.5 + (faceState.talking ? Math.sin(t * 5) * 6 : 0)
    set(part.right, 'transform', `rotate(${r2((idle - tilt * 0.8) * hang + 6 * stretch)} ${right[0]} ${right[1]})`)
    poseArm('right', right)

    // Left: on the hip, up to the chin (thinking, or a glance at the wrist), or raised for a stretch.
    const up = Math.max(think, wrist * 0.8)
    const left = mixPose(mixPose(POSE.leftHip, POSE.leftChin, up), POSE.leftUp, stretch)
    // At rest it is never still: a slow sway, a flick of the wrist, and a small swing against the wave.
    const loose = reduce ? 0 : (1 - up) * (1 - stretch) * (1 - sleep * 0.7)
    const sway =
      loose *
      (Math.sin(t * 1.7 + 1) * 3.5 +
        Math.sin(t * 0.9) * 1.5 -
        waved * Math.sin(t * 11 + 2) * 7 +
        (faceState.talking ? Math.sin(t * 4.2) * 3 : 0))
    left[10] += loose * Math.sin(t * 2.3 + 0.5) * 7
    poseArm('left', left)
    set(part.left, 'transform', `rotate(${sway.toFixed(2)} 66 200)`)
  }

  const body = (dt, t, { lift, y, squash }, shaking, waved, { w, tapped }, tilted) => {
    const [, confused] = mood
    // It bobs (slow breathing while dozing) and the legs stretch, so the feet stay planted.
    const bob = reduce ? 0 : Math.sin(t * (2.2 - sleep * 1.4)) * 3 + lift + y - 10 * stretch
    if (dt > 0.001 && prevBob !== null) {
      const speed = (bob - prevBob) / dt
      const kick = prevSpeed - speed // up droops the bells, a landing flicks them up
      bells = springStep(bells, kick, dt, 200, 9)
      knob = springStep(knob, kick * 1.6, dt, 120, 6, 20)
      prevSpeed = speed
    }
    prevBob = bob
    set(part.bell0, 'transform', `rotate(${r2(-bells.x)} 96 96) rotate(-28 96 82)`)
    set(part.bell1, 'transform', `rotate(${r2(bells.x)} 224 96) rotate(28 224 82)`)
    const x = Math.sin(t * 70) * 3 * shaking + 6 * w
    const tilt = Math.sin(t * 45) * 2.5 * shaking + 7 * confused - 4 * think - 4 * yawn
    set(
      part.body,
      'transform',
      `translate(${r2(x)} ${r2(bob)}) rotate(${r2(tilted)} 160 290) rotate(${r2(tilt)} 160 175) translate(160 280) scale(${r3(1 / Math.sqrt(squash))} ${r3(squash)}) translate(-160 -280)`,
    )
    // The leg without the weight bends at the knee.
    LEGS.forEach(({ hip, foot, side }, i) => {
      const free = (1 - side * w) / 2 + (side > 0 ? tapped * 0.4 : 0)
      set(part[`leg${i}`], 'd', legPath(r2(hip + x), r2(268 + bob), foot, r2(side * 9 * free)))
    })
    set(part.shoe1, 'transform', `rotate(${r2(-13 * tapped)} 176 360)`)
    const rattle = shaking > 0 ? Math.sin(t * 60) * 20 * shaking : waved > 0.2 ? Math.sin(t * 40) * 10 : 0
    set(part.hammer, 'transform', `rotate(${r2(rattle + knob.x)} 160 70)`)
  }

  // The visitor's own time. The hands spin while thinking, then run on to the next full turn so they
  // settle back on it; each second the minute hand gives a small mechanical tick.
  const clock = (now, dt) => {
    if (faceState.thinking && !reduce) spin += dt * 540 * think
    else if (spin) {
      const full = Math.ceil(spin / 360 - 0.001) * 360
      spin = approach(spin, full, dt, 6)
      if (Math.abs(full - spin) < 0.5) spin = 0
    }
    const d = new Date()
    const min = d.getMinutes() + d.getSeconds() / 60
    const hour = (d.getHours() % 12) + min / 60
    if (d.getSeconds() !== lastSec) {
      lastSec = d.getSeconds()
      tickAt = now
    }
    const tick = reduce || spin ? 0 : tickWobble(now - tickAt)
    set(part.minute, 'transform', `rotate(${r2(min * 6 + spin + tick)} ${DIAL.x} ${DIAL.y})`)
    set(part.hour, 'transform', `rotate(${r2(hour * 30 + spin / 12)} ${DIAL.x} ${DIAL.y})`)
  }

  let raf = 0
  let last = born
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const t = now / 1000
    const busy = faceState.thinking || faceState.talking || ring.running
    rest(now, dt, busy)
    idleBit(now, dt, busy)
    eyes(now, dt, t)
    face(dt, t)
    const jump = jumps(now)
    const shaking = alarm(now, t)
    const waved = waving(now)
    const stand = standing(now, dt, waved)
    const tilted = 2.5 * stand.w + 4 * lean + 4 * waved // degrees: weight, gaze and wave
    arms(t, waved, tilted)
    body(dt, t, jump, shaking, waved, stand, tilted)
    clock(now, dt)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  const wake = () => {
    if (sleep > 0.5) blink.start(performance.now()) // a quick blink as the eyes open
    lastInput = performance.now()
  }
  const onMove = (e) => {
    pointer = { x: e.clientX, y: e.clientY }
    wake()
  }
  const onLeave = () => (pointer = null)
  const onScroll = () => {
    if (window.scrollY > lastScrollY + 2) glanceUntil = performance.now() + 1200
    lastScrollY = window.scrollY
    wake()
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerleave', onLeave)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('keydown', wake)
  window.addEventListener('touchstart', wake, { passive: true })

  // Kairo stands in the hero, so once that has scrolled away there is nothing to draw. The tour parks
  // it in a corner of the screen, so then it keeps going.
  let running = true
  let touring = false
  const run = () => {
    if (running) return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  const io = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting || touring) run()
      else if (running) {
        running = false
        cancelAnimationFrame(raf)
      }
    },
    { rootMargin: '100px' },
  )
  io.observe(svg)

  return {
    lookAt(el, until = Infinity) {
      target.el = el
      target.until = until
    },
    lookAway(el) {
      if (target.el === el) target.el = null
    },
    ring() {
      wake()
      ring.start(performance.now())
    },
    // Goodbye, to the visitor. If a wave is already going, it carries on from the same height.
    wave() {
      target.el = null
      wake()
      const now = performance.now()
      const k = wave.progress(now) ?? 0
      wave.start(now - Math.max(0, Math.min(k, 1 - k)) * WAVE_MS)
    },
    hop: () => !reduce && hop.start(performance.now()),
    nod: () => !reduce && nod.start(performance.now()),
    tour(on) {
      touring = on
      if (on) run()
      else target.el = null
    },
    stop() {
      io.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', wake)
      window.removeEventListener('touchstart', wake)
    },
  }
}
