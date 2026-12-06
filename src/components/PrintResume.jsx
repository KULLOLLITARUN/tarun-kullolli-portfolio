import { resumeContent } from '../resumeContent.js'

// The page that prints (Ctrl+P, or "Print / Save as PDF" in recruiter mode): a conventional
// one-page résumé laid out for applicant tracking systems (ATS). Content and order come from
// resumeContent.js (from data.js), which the Word file (public/resume.docx) uses too.
// public/resume.pdf is generated from this page (npm run resume), so the download buttons serve the
// same résumé. Only mounted while printing (App.jsx); styled under "Print résumé" in styles.css.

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

// The project's links written out ("Live: pbip-sentinel.netlify.app · Code: github.com/…").
function ProjectLinks({ links }) {
  if (!links.length) return null
  return (
    <p className="pr-links">
      {links.map((l, i) => (
        <span key={l.label}>
          {i > 0 && ' · '}
          {l.label}: <a href={l.href}>{l.text}</a>
        </span>
      ))}
    </p>
  )
}

export default function PrintResume() {
  const r = resumeContent()
  return (
    <article className="pr" aria-label="Résumé">
      <header className="pr-head">
        <h1>{r.name}</h1>
        {/* Role and location share a line, so the résumé still fits on one page. */}
        <p className="pr-role">
          {r.role}
          {r.location && (
            <>
              <span className="pr-sep"> | </span>
              {r.location}
            </>
          )}
        </p>
        <p className="pr-contact">
          {r.contact.map((c, i) => (
            <span key={c.href}>
              {i > 0 && <span className="pr-sep"> | </span>}
              <a href={c.href}>{c.text}</a>
            </span>
          ))}
        </p>
      </header>

      <section>
        <h2>Summary</h2>
        <p>{r.summary}</p>
      </section>

      <section>
        <h2>Skills</h2>
        <ul>
          {r.skills.map((g) => (
            <li key={g.group}>
              <strong>{g.group}:</strong> {g.items}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Experience</h2>
        {r.jobs.map((j) => (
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
        {r.projects.map((p) => (
          <Entry key={p.title} title={p.title} detail={p.stack}>
            <ProjectLinks links={p.links} />
            <ul>
              {p.points.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </Entry>
        ))}
      </section>

      <section>
        <h2>Education</h2>
        {/* School and dates on one line, the degree on the next: the layout parsers read best. */}
        {r.education.map((e) => (
          <Entry key={e.school} title={e.school} date={e.period}>
            <ul>
              <li>{e.detail}</li>
            </ul>
          </Entry>
        ))}
      </section>

      {r.certifications && (
        <section>
          <h2>Certifications</h2>
          <p>{r.certifications}</p>
        </section>
      )}
    </article>
  )
}
