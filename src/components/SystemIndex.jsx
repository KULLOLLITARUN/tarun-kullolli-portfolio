import { certifications, siteEducation, skills } from '../data.js'
import { isRealLink } from '../links.js'
import SectionHead from './SectionHead.jsx'

export default function SystemIndex() {
  return (
    <section id="system" className="section" aria-labelledby="system-title">
      <SectionHead id="system-title" title="Skills" />

      <div className="panel skill-groups">
        {skills
          .filter((g) => g.items.length)
          .map((g) => (
            <div key={g.group}>
              <h3>{g.group}</h3>
              <ul>
                {g.items.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          ))}
      </div>

      <div className="system-split">
        <div className="panel">
          <h3>Education</h3>
          <ul className="plain-list">
            {siteEducation.map((e) => (
              <li key={e.school}>
                <span>{e.school}</span>
                <span className="dim">{[...e.detail.split(' · '), e.period].join(', ')}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel">
          <h3>Certifications</h3>
          <ul className="plain-list">
            {certifications.map((c) => (
              <li key={c.name}>
                {isRealLink(c.link) ? (
                  <a href={c.link} target="_blank" rel="noreferrer">
                    {c.name} <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <span>{c.name}</span>
                )}
                <span className="dim">{c.issuer}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
