import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../hooks.js'
import { DARK, Hand, INK, LIGHT, SHOE } from './mascot/Hand.jsx'
import { DIAL, SOLE, VIEW, walk } from './mascot/walk.js'

const HAND_SPOTS = [0, 90, 180, 270] // the quarter hours

function Leg({ name, hip, foot }) {
  return (
    <g data-part={name} stroke={INK}>
      <line x1={hip} y1="90" x2={foot} y2="116" strokeWidth="3.5" strokeLinecap="round" />
      <path
        d={`M${foot - 10},${SOLE} Q${foot - 10},${SOLE - 9} ${foot},${SOLE - 9} Q${foot + 9},${SOLE - 9} ${foot + 9},${SOLE} Z`}
        style={{ fill: SHOE }}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </g>
  )
}

// A rubber-hose arm: ink outline, coloured core, and the big Kairo's hand scaled down at its end.
function Arm({ d, hand }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d={d} fill="none" style={{ stroke: LIGHT }} strokeWidth="3.5" strokeLinecap="round" />
      <g transform={`${hand} scale(0.34)`}>
        <Hand stroke={5.5} />
      </g>
    </>
  )
}

// A small Kairo that walks along the career timeline as you scroll (mascot/walk.js moves the parts
// named with data-part). It has to sit next to the timeline's <ol>.
export default function TimelineTick() {
  const reduce = useReducedMotion()
  const host = useRef(null)
  const burst = useRef(null)

  useEffect(() => {
    const list = host.current.parentElement.querySelector('.acts')
    return walk(host.current, { list, burst: burst.current, reduce })
  }, [reduce])

  return (
    <>
      <span ref={burst} className="tl-burst" aria-hidden="true" />
      <div ref={host} className="tl-tick" aria-hidden="true">
        <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}>
          <defs>
            <linearGradient id="mtick-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: LIGHT }} />
              <stop offset="1" style={{ stopColor: DARK }} />
            </linearGradient>
            <radialGradient id="mtick-dial" cx="0.45" cy="0.4" r="0.7">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="1" stopColor="#f3e6cc" />
            </radialGradient>
          </defs>

          <Leg name="leg0" hip={43} foot={41} />
          <Leg name="leg1" hip={57} foot={59} />
          <g data-part="body">
            {/* Bells and hammer */}
            <g fill="url(#mtick-body)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
              <path d="M14,26 A12,12 0 0 1 38,22 Z" />
              <path d="M62,22 A12,12 0 0 1 86,26 Z" />
            </g>
            <line x1="50" y1="24" x2="50" y2="14" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="50" cy="12" r="3.5" style={{ fill: SHOE }} stroke={INK} strokeWidth="2" />

            {/* The left arm, on the hip */}
            <Arm d="M18,66 C6,70 6,82 14,88" hand="translate(18 91) rotate(127)" />

            <circle cx={DIAL.x} cy={DIAL.y} r="34" fill="url(#mtick-body)" stroke={INK} strokeWidth="3" />
            <circle cx={DIAL.x} cy={DIAL.y} r="28" fill="url(#mtick-dial)" stroke={INK} strokeWidth="2" />
            <g stroke={INK} strokeWidth="2.5" strokeLinecap="round">
              {HAND_SPOTS.map((deg) => {
                const [x, y] = [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)]
                return (
                  <line key={deg} x1={DIAL.x + x * 22} y1={DIAL.y + y * 22} x2={DIAL.x + x * 26} y2={DIAL.y + y * 26} />
                )
              })}
            </g>
            <g style={{ stroke: DARK }} strokeLinecap="round">
              <line
                data-part="hour"
                x1={DIAL.x}
                y1={DIAL.y}
                x2={DIAL.x}
                y2={DIAL.y - 13}
                strokeWidth="3"
                opacity="0.6"
              />
              <line
                data-part="minute"
                x1={DIAL.x}
                y1={DIAL.y}
                x2={DIAL.x}
                y2={DIAL.y - 20}
                strokeWidth="2"
                opacity="0.6"
              />
            </g>

            {/* Face */}
            <g fill="#fb7185" opacity="0.5">
              <ellipse cx="34" cy="66" rx="4" ry="2.4" />
              <ellipse cx="66" cy="66" rx="4" ry="2.4" />
            </g>
            <g fill="#fff" stroke={INK} strokeWidth="2">
              <ellipse cx="41" cy="51" rx="6.5" ry="8.5" />
              <ellipse cx="59" cy="51" rx="6.5" ry="8.5" />
            </g>
            <g data-part="pupils" fill={INK}>
              <ellipse cx="41" cy="52" rx="3.2" ry="4.2" />
              <ellipse cx="59" cy="52" rx="3.2" ry="4.2" />
            </g>
            <circle cx={DIAL.x} cy={DIAL.y} r="2.2" fill={INK} />
            <path d="M42,68 Q50,75 58,68" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />

            {/* The right arm waves */}
            <g data-part="arm">
              <Arm d="M82,60 C94,56 96,46 93,38" hand="translate(92 32.5) rotate(-12)" />
            </g>
          </g>
        </svg>
      </div>
    </>
  )
}
