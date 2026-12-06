// Shared "holographic" visuals used by the project cards and the project panel.
import { projectSlug } from '../projectSlug.js'

function rng(seed) {
  let s = (seed + 1) * 9973
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

// A small arrowhead at (x, y), pointing at `deg` degrees.
const Arrow = ({ x, y, deg, className = 'holo-arrow' }) => (
  <polygon className={className} points="3,0 -2.5,-2.6 -2.5,2.6" transform={`translate(${x} ${y}) rotate(${deg})`} />
)
const toDeg = (dx, dy) => +((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)

// A project's pipeline (or its stack) drawn as a small system diagram: nodes linked by "data flow"
// lines with arrows, in order. `ordered` numbers the stages; `loop` ({ from, to }, from the
// walk-through's retry step) draws the retry path back as a dashed curve under the diagram.
export function StackFlow({ stack, seed, ordered = false, loop = null }) {
  const nodes = stack.slice(0, 6)
  const W = 240
  const H = loop ? 132 : 110
  const width = (label) => Math.max(40, label.length * 5.4 + 14)
  const pts = nodes.map((label, i) => {
    const w = width(label)
    const x = nodes.length === 1 ? W / 2 : 34 + (i * (W - 68)) / (nodes.length - 1)
    // Keep every node fully inside the diagram.
    return { label, w, x: Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, x)), y: i % 2 ? 76 : 34 }
  })
  const r = rng(seed)
  const from = loop && pts.find((p) => p.label === loop.from)
  const to = loop && pts.find((p) => p.label === loop.to)
  // The retry curve leaves the bottom of `from`, dips under the diagram and comes up into `to`.
  const BOTTOM = 122
  const back = from && to && `M${from.x},${from.y + 10} C${from.x},${BOTTOM} ${to.x},${BOTTOM} ${to.x},${to.y + 10}`
  const backMid = from && to && 0.125 * (from.y + 10) + 0.75 * BOTTOM + 0.125 * (to.y + 10)
  return (
    <>
      <svg className="holo-flow" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {/* faint grid */}
        {Array.from({ length: 7 }, (_, i) => (
          <line key={`g${i}`} className="holo-grid" x1={i * 40} y1="0" x2={i * 40} y2={H} />
        ))}
        {pts.slice(1).map((p, i) => {
          const a = pts[i]
          const mx = (a.x + p.x) / 2
          const d = `M${a.x},${a.y} C${mx},${a.y} ${mx},${p.y} ${p.x},${p.y}`
          // Arrow halfway along, pointing the way the curve runs there (its tangent at t = 0.5).
          return (
            <g key={`e${i}`}>
              <path className="holo-edge-line" d={d} />
              <path className="holo-pulse" d={d} style={{ animationDelay: `${(i * 0.4 + r()).toFixed(2)}s` }} />
              <Arrow x={mx} y={(a.y + p.y) / 2} deg={toDeg(0.75 * (p.x - a.x), 1.5 * (p.y - a.y))} />
            </g>
          )
        })}
        {back && (
          <g className="holo-loop">
            <path d={back} />
            <Arrow x={to.x} y={to.y + 13} deg={-90} className="holo-loop-arrow" />
            <text x={(from.x + to.x) / 2} y={backMid + 8} textAnchor="middle">
              ↺ retry
            </text>
          </g>
        )}
        {pts.map((p, i) => {
          const { w } = p
          return (
            <g key={p.label} className="holo-node">
              <rect x={p.x - w / 2} y={p.y - 10} width={w} height="20" rx="4" />
              {ordered ? (
                <text className="holo-num" x={p.x - w / 2 + 7} y={p.y + 2.6} textAnchor="middle">
                  {i + 1}
                </text>
              ) : (
                <circle cx={p.x - w / 2 + 7} cy={p.y} r="2" />
              )}
              <text x={p.x + 3} y={p.y + 3.2} textAnchor="middle">
                {p.label}
              </text>
            </g>
          )
        })}
      </svg>
      {/* The diagram for screen readers. */}
      {ordered ? (
        <ol className="sr-only">
          {nodes.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ol>
      ) : (
        <p className="sr-only">{nodes.join(', ')}</p>
      )}
      {back && (
        <p className="sr-only">
          {loop.from} retries from {loop.to}.
        </p>
      )}
    </>
  )
}

// URL-friendly id for a project, used in #project/<slug> links (shared with Kairo's chat).
export { projectSlug }

// Real links only ('#' placeholders are hidden).
export const projectLinks = (e) => Object.entries(e.links || {}).filter(([, url]) => url && url !== '#')
