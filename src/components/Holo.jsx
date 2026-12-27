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
// lines with arrows, in order. `ordered` numbers the stages; `loop` ({ from, to, label? }, from the
// walk-through's retry step) draws the retry path back as a dashed curve under the diagram, named
// "retry" unless the step gives its own label. `skip` ({ from, to, label }, from the project's data)
// draws a path that leaves stages out as a dashed curve over the diagram.
export function StackFlow({ stack, seed, ordered = false, loop = null, skip = null }) {
  const nodes = stack.slice(0, 6)
  const W = 240
  const H = loop ? 132 : 110
  const TOP = skip ? -24 : 0 // room above the nodes for the skip curve's label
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
  // The skip curve leaves the top of its first stage, arcs over the ones it leaves out and comes down
  // into its last.
  const sFrom = skip && pts.find((p) => p.label === skip.from)
  const sTo = skip && pts.find((p) => p.label === skip.to)
  const OVER = -30
  const over = sFrom && sTo && `M${sFrom.x},${sFrom.y - 10} C${sFrom.x},${OVER} ${sTo.x},${OVER} ${sTo.x},${sTo.y - 10}`
  const overMid = sFrom && sTo && 0.125 * (sFrom.y - 10) + 0.75 * OVER + 0.125 * (sTo.y - 10)
  return (
    <>
      <svg className="holo-flow" viewBox={`0 ${TOP} ${W} ${H - TOP}`} aria-hidden="true">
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
              {loop.label || 'retry'}
            </text>
          </g>
        )}
        {over && (
          <g className="holo-skip">
            <path d={over} />
            <Arrow x={sTo.x} y={sTo.y - 13} deg={90} className="holo-skip-arrow" />
            <text x={(sFrom.x + sTo.x) / 2} y={overMid - 3} textAnchor="middle">
              {skip.label}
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
          {loop.label
            ? `${loop.from} goes back to ${loop.to} for ${loop.label}.`
            : `${loop.from} retries from ${loop.to}.`}
        </p>
      )}
      {over && (
        <p className="sr-only">
          With {skip.label}, {skip.from} goes straight to {skip.to}.
        </p>
      )}
    </>
  )
}
