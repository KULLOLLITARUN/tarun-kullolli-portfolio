// The chat header's icon: a small arc reactor that shows what Kairo is doing. It is
// complete from the first frame, and one light runs round the coils when the chat opens; after that `state` ('idle' | 'listening' | 'thinking' | 'answering' |
// 'offline') picks the motion in styles.css. Decorative: the words beside it say the same.
const COILS = Array.from({ length: 10 }, (_, i) => i)

export default function ArcReactor({ state }) {
  return (
    <svg className={`reactor is-${state}`} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="reactor-core">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".45" stopColor="#d9f6ff" />
          <stop offset="1" stopColor="#38bdf8" />
        </radialGradient>
        <radialGradient id="reactor-glow">
          <stop offset=".5" stopColor="#7fe3ff" />
          <stop offset=".8" stopColor="#1693d6" />
          <stop offset="1" stopColor="#0a3a66" />
        </radialGradient>
        {/* The coils take the colour of the big orb's shell (theme.js); the blue stays. */}
        <linearGradient id="reactor-metal">
          <stop className="reactor-shade" offset="0" />
          <stop className="reactor-shine" offset=".5" />
          <stop className="reactor-shade" offset="1" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill="url(#reactor-glow)" stroke="#0b1016" strokeWidth="3" />
      <circle cx="50" cy="50" r="48.8" fill="none" stroke="#8fa3b3" />
      {COILS.map((i) => (
        <g key={i} transform={`rotate(${i * 36} 50 50)`}>
          <g style={{ '--i': i }}>
            <rect x="41" y="3.5" width="18" height="18" rx="1.5" fill="#10151b" />
            <rect x="43" y="6" width="14" height="13" fill="url(#reactor-metal)" />
            {/* Its own element, so the end of a "thinking" run never replays the opening one. */}
            <rect className="reactor-open" x="43" y="6" width="14" height="13" fill="#8fe9ff" />
            <rect className="reactor-lit" x="43" y="6" width="14" height="13" fill="#8fe9ff" />
          </g>
        </g>
      ))}
      <circle cx="50" cy="50" r="27" fill="#0c141c" />
      <circle cx="50" cy="50" r="25.5" fill="none" stroke="#4cc9ff" strokeWidth="3" strokeDasharray="5.3 2.71" />
      <circle cx="50" cy="50" r="20" fill="none" stroke="#a9d8ee" strokeWidth="3" />
      <circle className="reactor-core" cx="50" cy="50" r="14" fill="url(#reactor-core)" />
    </svg>
  )
}
