import { certifications, siteEducation } from '../data.js'
import { isRealLink } from '../links.js'
import SectionHead from './SectionHead.jsx'
import SkillMap from './SkillMap.jsx'

export default function SystemIndex() {
  return (
    <section id="system" className="section" aria-labelledby="system-title">
      <SectionHead id="system-title" title="Skills">
        What I work with, and the projects where you can see it.
      </SectionHead>

      <SkillMap />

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
