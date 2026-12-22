// Kairo's colours. The clock and the shoes follow the theme.
export const INK = '#0b1324'
export const LIGHT = 'rgb(var(--tick-a-rgb))'
export const DARK = 'rgb(var(--tick-b-rgb))'
export const SHOE = 'rgb(var(--shoe-rgb))'
const SKIN = '#f6d5bb'

// Kairo's hand: four fingers, a thumb, a palm that covers their bases, and a cuff. The small Kairo on
// the timeline draws it scaled down, with a thicker `stroke` so the outline still reads.
export function Hand({ stroke = 3.4 }) {
  return (
    <g transform="scale(1.1) translate(0 -2)">
      <g fill={SKIN} stroke={INK} strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round">
        <rect x="9" y="-22" width="7.5" height="26" rx="3.75" transform="rotate(48 12 2)" />
        <rect x="-15" y="-24" width="7" height="28" rx="3.5" transform="rotate(-16 -11 -4)" />
        <rect x="-8" y="-31" width="7.5" height="35" rx="3.75" transform="rotate(-6 -5 -4)" />
        <rect x="-1" y="-34" width="7.5" height="38" rx="3.75" transform="rotate(3 2 -4)" />
        <rect x="6" y="-30" width="7.5" height="34" rx="3.75" transform="rotate(12 9 -4)" />
        <path d="M-16,4 Q-18,-8 -14,-8 L14,-8 Q18,-8 16,6 Q15,16 0,16 Q-15,16 -16,4 Z" />
      </g>
      <rect x="-14" y="10" width="28" height="9" rx="4" fill="#fff" stroke={INK} strokeWidth={stroke} />
    </g>
  )
}
