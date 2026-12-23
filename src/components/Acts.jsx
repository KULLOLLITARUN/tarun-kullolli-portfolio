import { acts } from '../data.js'
import { useWide } from '../hooks.js'
import SectionHead from './SectionHead.jsx'
import TimelineTick from './TimelineTick.jsx'

export default function Acts() {
  const wide = useWide()
  return (
    <section id="acts" className="section" aria-labelledby="acts-title">
      <SectionHead id="acts-title" title="Career">
        A computer science degree, a full-stack internship, and AI engineering at Quintesys since July 2025.
      </SectionHead>

      {/* The particle scene draws this timeline (#acts .acts). On phones and tablets a mini Kairo walks
          along it; on a computer Kairo is the orb. */}
      <div className="acts-wrap">
        <ol className="acts" style={{ '--acts': acts.length }}>
          {acts.map((a) => {
            const now = /present/i.test(a.period)
            return (
              <li key={a.title} className={`act${now ? ' is-now' : ''}`}>
                <div className="act-panel">
                  <p className="act-period">{a.period}</p>
                  <h3>{a.title}</h3>
                  <p className="act-org">{a.org}</p>
                  <ul>
                    {a.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              </li>
            )
          })}
        </ol>
        {!wide && <TimelineTick />}
      </div>
    </section>
  )
}
