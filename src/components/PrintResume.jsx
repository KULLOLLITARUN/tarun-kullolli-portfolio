import { acts, certifications, education, experiments, profile, skills } from '../data.js'

// The page that prints (Ctrl+P, or "Print / Save as PDF" in recruiter mode): a conventional
// one-page résumé laid out for applicant tracking systems (ATS): one column, standard section
// names, contact details in the body, links written out as text, and dated entries newest first,
// so the top job reads as the current one. Order: summary, skills, experience, projects,
// education, certifications. Everything comes from data.js. public/resume.pdf is generated from
// this page (npm run resume), so the download buttons serve the same résumé.
// Only mounted while printing (App.jsx); styled under "Print résumé" in styles.css.

const startOf = (period) => {
  const t = Date.parse(`1 ${period.split(/[–-]/)[0].trim()}`)
  return Number.isNaN(t) ? 0 : t
}
const jobs = acts
  .filter((a) => a.name !== 'Next' && a.name !== 'Foundations')
  .sort((a, b) => startOf(b.period) - startOf(a.period))
const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

function Entry({ title, detail, date, children }) {
  return (
    <div className="pr-entry">
      <p className="pr-entry-head">
        <span>
          <strong>{title}</strong>
          {detail && <em> {detail}</em>}
        </span>
        {date && <span className="pr-date">{date}</span>}
      </p>
      {children}
    </div>
  )
}

// The project's links written out ("Live: pbip-sentinel.netlify.app · Code: github.com/…"), since
// many ATS parsers keep only the visible text, not the address behind it ('#' links are hidden).
function ProjectLinks({ links = {} }) {
  const items = [
    ['Live', links.live],
    ['Code', links.code],
  ].filter(([, url]) => url && url !== '#')
  if (!items.length) return null
  return (
    <p className="pr-links">
      {items.map(([label, url], i) => (
        <span key={label}>
          {i > 0 && ' · '}
          {label}: <a href={url}>{bare(url)}</a>
        </span>
      ))}
    </p>
  )
}

export default function PrintResume() {
  const contact = [
    { text: profile.email, href: `mailto:${profile.email}` },
    { text: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
    ...Object.values(profile.links)
      .filter((url) => url && url !== '#')
      .map((url) => ({ text: bare(url), href: url })),
  ]

  return (
    <article className="pr" aria-label="Résumé">
      <header className="pr-head">
        <h1>{profile.name}</h1>
        <p className="pr-role">{profile.role}</p>
        <p className="pr-contact">
          {contact.map((c, i) => (
            <span key={c.href}>
              {i > 0 && <span className="pr-sep"> | </span>}
              <a href={c.href}>{c.text}</a>
            </span>
          ))}
        </p>
      </header>

      <section>
        <h2>Summary</h2>
        <p>{profile.summary}</p>
      </section>

      <section>
        <h2>Skills</h2>
        <ul>
          {skills
            .filter((g) => g.items.length)
            .map((g) => (
              <li key={g.group}>
                <strong>{g.group}:</strong> {g.items.join(', ')}
              </li>
            ))}
        </ul>
      </section>

      <section>
        <h2>Experience</h2>
        {jobs.map((j) => (
          // Job title (and dates) on one line, the company on the next: on one line, "Title | Company"
          // is read as a single field, and the first bullet can be taken for the company.
          <Entry key={j.title} title={j.title} date={j.period}>
            <p className="pr-org">{j.org}</p>
            <ul>
              {j.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Entry>
        ))}
      </section>

      <section>
        <h2>Projects</h2>
        {experiments.map((e) => (
          <Entry key={e.title} title={e.title} detail={`(${e.stack.join(', ')})`}>
            <ProjectLinks links={e.links} />
            <ul>
              <li>{e.description}</li>
              {e.result && <li>{e.result}.</li>}
            </ul>
          </Entry>
        ))}
      </section>

      <section>
        <h2>Education</h2>
        {/* School and dates on one line, the degree on the next: the layout parsers read best. */}
        {education.map((e) => (
          <Entry key={e.school} title={e.school} date={e.period}>
            <ul>
              <li>{e.detail.replace(' · ', ' (') + (e.detail.includes(' · ') ? ')' : '')}</li>
            </ul>
          </Entry>
        ))}
      </section>

      {certifications.length > 0 && (
        <section>
          <h2>Certifications</h2>
          <p>{certifications.map((c) => `${c.name} (${c.issuer})`).join(' · ')}</p>
        </section>
      )}
    </article>
  )
}
