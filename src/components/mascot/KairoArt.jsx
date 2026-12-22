import { memo } from 'react'
import { DARK, Hand, INK, LIGHT, SHOE } from './Hand.jsx'
import { armPath, DIAL, EYES, handTransform, POSE } from './poses.js'

const PALE = 'rgb(var(--glass-pale-rgb))'

// With the orb as the avatar the click target covers the orb instead: its rim is about 19% of the
// hero's height from its centre, and this drawing is 38% of the hero's height for 400 units. Keep
// .mascot-key.is-orb and .mascot-bubble-anchor.is-orb (styles.css) in step.
const HIT_R = { kairo: 125, orb: 225 }
const HIT_Y = { kairo: DIAL.y - 20, orb: DIAL.y - 29 }

const HOUR_MARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2
  const big = i % 3 === 0
  const inner = big ? 70 : 75
  return {
    x1: DIAL.x + Math.sin(a) * inner,
    y1: DIAL.y - Math.cos(a) * inner,
    x2: DIAL.x + Math.sin(a) * 82,
    y2: DIAL.y - Math.cos(a) * 82,
    strokeWidth: big ? 5 : 3,
  }
})

// A rubber-hose arm: ink outline, coloured core, hand.
function Arm({ name, pose }) {
  const d = armPath(pose)
  return (
    <>
      <path data-part={`${name}Ink`} d={d} fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
      <path
        data-part={`${name}Core`}
        d={d}
        fill="none"
        style={{ stroke: LIGHT }}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <g data-part={`${name}Hand`} transform={handTransform(pose)}>
        <Hand />
      </g>
    </>
  )
}

// Kairo's drawing. loop.js finds the parts it moves by their data-part name.
function KairoArt({ ref, asOrb, cursor, onPress }) {
  const hit = asOrb ? 'orb' : 'kairo'
  return (
    <svg ref={ref} viewBox="0 0 320 400" className="mascot-svg">
      <defs>
        <linearGradient id="tick-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: LIGHT }} />
          <stop offset="1" style={{ stopColor: DARK }} />
        </linearGradient>
        <radialGradient id="tick-dial" cx="0.45" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#f3e6cc" />
        </radialGradient>
        <radialGradient id="tick-floor">
          <stop offset="0" style={{ stopColor: LIGHT }} stopOpacity="0.55" />
          <stop offset="0.6" style={{ stopColor: DARK }} stopOpacity="0.18" />
          <stop offset="1" style={{ stopColor: DARK }} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tick-angry">
          <stop offset="0" stopColor="#ef4444" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ef4444" stopOpacity="1" />
        </radialGradient>
        <pattern id="tick-scan" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="1.4" fill="#ffffff" opacity="0.18" />
        </pattern>
        <clipPath id="tick-clip">
          <circle cx={DIAL.x} cy={DIAL.y} r="105" />
        </clipPath>
      </defs>

      {/* Light pool where Kairo stands on the chat box */}
      <ellipse cx="160" cy="366" rx="86" ry="11" fill="url(#tick-floor)" />

      {/* Legs and shoes are outside the bobbing body, so the feet stay planted */}
      <g stroke={INK} strokeWidth="7" strokeLinecap="round">
        <line data-part="leg0" x1="138" y1="268" x2="132" y2="348" />
        <line data-part="leg1" x1="182" y1="268" x2="188" y2="348" />
      </g>
      <g style={{ fill: SHOE }} stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <path d="M108,360 Q108,342 130,343 Q148,344 148,360 Z" />
        <path d="M172,360 Q172,344 190,343 Q212,342 212,360 Z" />
      </g>

      <g data-part="body">
        <g data-part="steam" opacity="0" fill="#e2e8f0">
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} r="4" />
          ))}
        </g>

        <g fill="url(#tick-body)" stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <g data-part="bell0" transform="rotate(-28 96 82)">
            <path d="M64,96 A32,32 0 0 1 128,96 Z" />
            <circle cx="96" cy="60" r="5" fill={INK} stroke="none" />
          </g>
          <g data-part="bell1" transform="rotate(28 224 82)">
            <path d="M192,96 A32,32 0 0 1 256,96 Z" />
            <circle cx="224" cy="60" r="5" fill={INK} stroke="none" />
          </g>
        </g>
        <g data-part="hammer" stroke={INK}>
          <line x1="160" y1="70" x2="160" y2="46" strokeWidth="5" strokeLinecap="round" />
          <circle cx="160" cy="42" r="7" style={{ fill: SHOE }} strokeWidth="4" />
        </g>
        <g data-part="rings" opacity="0" style={{ stroke: SHOE }} strokeWidth="4" strokeLinecap="round">
          <path d="M52,70 L38,62 M50,86 L34,86 M58,54 L48,42" />
          <path d="M268,70 L282,62 M270,86 L286,86 M262,54 L272,42" />
        </g>

        <circle cx={DIAL.x} cy={DIAL.y} r="105" fill="url(#tick-body)" stroke={INK} strokeWidth="6" />
        <circle cx={DIAL.x} cy={DIAL.y} r="88" fill="url(#tick-dial)" stroke={INK} strokeWidth="4" />
        <circle data-part="anger" cx={DIAL.x} cy={DIAL.y} r="86" fill="url(#tick-angry)" opacity="0" />
        <g stroke={INK} strokeLinecap="round">
          {HOUR_MARKS.map((m, i) => (
            <line key={i} {...m} />
          ))}
        </g>
        <g style={{ stroke: DARK }} strokeLinecap="round">
          <line data-part="hour" x1={DIAL.x} y1={DIAL.y} x2={DIAL.x} y2={DIAL.y - 40} strokeWidth="6" opacity="0.55" />
          <line
            data-part="minute"
            x1={DIAL.x}
            y1={DIAL.y}
            x2={DIAL.x}
            y2={DIAL.y - 62}
            strokeWidth="4"
            opacity="0.55"
          />
        </g>

        <g fill="#fb7185">
          <ellipse data-part="cheek0" cx="104" cy="196" rx="11" ry="6" opacity="0.45" />
          <ellipse data-part="cheek1" cx="216" cy="196" rx="11" ry="6" opacity="0.45" />
        </g>
        <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
          <path data-part="brow0" d="M110,121 Q128,111 146,121" />
          <path data-part="brow1" d="M174,121 Q192,111 210,121" />
        </g>
        {EYES.map((e, i) => (
          <g key={i} data-part={`eye${i}`}>
            <ellipse cx={e.x} cy={e.y} rx="21" ry="27" fill="#fff" stroke={INK} strokeWidth="4.5" />
            <g data-part={`pupil${i}`}>
              <ellipse cx={e.x} cy={e.y + 3} rx="10" ry="13" fill={INK} />
              <circle cx={e.x - 3} cy={e.y - 3} r="3.5" fill="#fff" />
            </g>
          </g>
        ))}
        {/* The pin that holds the clock hands is also the nose */}
        <circle cx={DIAL.x} cy={DIAL.y} r="6" fill={INK} />

        <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
          <path data-part="smile" d="M134,203 Q160,226 186,203" />
          <path data-part="hmm" d="M138,212 Q149,203 160,211 Q171,219 182,209" opacity="0" />
        </g>
        <g data-part="mouth" opacity="0">
          <path d="M134,203 Q160,246 186,203 Z" fill="#4a0d16" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <ellipse cx="160" cy="221" rx="11" ry="6" fill="#fb7185" />
        </g>

        {/* Hologram scan lines */}
        <rect x="40" y="60" width="240" height="240" fill="url(#tick-scan)" clipPath="url(#tick-clip)" />

        <g data-part="left">
          <Arm name="left" pose={POSE.leftHip} />
        </g>
        <g data-part="right">
          <Arm name="right" pose={POSE.rightWave} />
        </g>

        <g data-part="dots" opacity="0" style={{ fill: PALE }}>
          <circle cx="206" cy="40" r="5" />
          <circle cx="224" cy="25" r="6.5" />
          <circle cx="246" cy="13" r="8" />
        </g>
        <g data-part="question" opacity="0">
          <text
            textAnchor="middle"
            y="14"
            style={{ fill: 'var(--amber)' }}
            fontFamily="system-ui, sans-serif"
            fontWeight="800"
            fontSize="44"
          >
            ?
          </text>
        </g>

        <circle
          className="mascot-hit"
          data-cursor={cursor}
          cx={DIAL.x}
          cy={HIT_Y[hit]}
          r={HIT_R[hit]}
          fill="transparent"
          onClick={onPress}
        />
      </g>

      <g
        data-part="zzz"
        opacity="0"
        style={{ fill: PALE }}
        fontFamily="system-ui, sans-serif"
        fontWeight="800"
        fontSize="22"
      >
        <text>z</text>
        <text>z</text>
        <text>z</text>
      </g>
    </svg>
  )
}

export default memo(KairoArt)
