import { useLayoutEffect, useRef, useState } from 'react'
import { experiments, projectsWith, skills } from '../data.js'
import { projectSlug } from '../projectSlug.js'

const groups = skills.filter((g) => g.items.length)
// The first and the last group on the left of the projects, the others on the right.
const SIDES = [
  ['left', groups.filter((_, i) => i === 0 || i === groups.length - 1)],
  ['right', groups.slice(1, -1)],
]
const all = groups.flatMap((g) => g.items)
const usedBy = (project) => all.filter((name) => projectsWith(name).includes(project))
const pairs = all.flatMap((name) => projectsWith(name).map((e) => [name, e.title]))

// The skills as a star chart: a line joins a skill to each project that uses it, and the more projects
// use it, the larger its star. Pointing at either end, or picking a project, lights its lines. On phones
// there are no lines (styles.css): picking a project lights its skills.
export default function SkillMap() {
  const map = useRef(null)
  const [lines, setLines] = useState([])
  const [picked, setPicked] = useState(null) // a project's title, until it is pressed again
  const [pointed, setPointed] = useState(null) // { skill } or { project }

  // The lines follow the text, so they are measured, again whenever the map changes size.
  useLayoutEffect(() => {
    const measure = () => {
      const o = map.current.getBoundingClientRect()
      const find = (kind) =>
        new Map([...map.current.querySelectorAll(`[data-${kind}]`)].map((el) => [el.dataset[kind], el]))
      const stars = find('star')
      const projects = find('project')
      setLines(
        pairs.map(([skill, project]) => {
          const a = stars.get(skill).getBoundingClientRect()
          const b = projects.get(project).getBoundingClientRect()
          const x1 = a.left + a.width / 2 - o.left
          const x2 = (a.left < b.left ? b.left : b.right) - o.left
          return { skill, project, x1, y1: a.top + a.height / 2 - o.top, x2, y2: b.top + b.height / 2 - o.top }
        }),
      )
    }
    const watch = new ResizeObserver(measure)
    watch.observe(map.current)
    document.fonts?.ready.then(() => map.current && measure())
    return () => watch.disconnect()
  }, [])

  const project = pointed?.project ?? (pointed ? null : picked)
  const skill = pointed?.skill
  const litSkill = (name) => name === skill || projectsWith(name).some((e) => e.title === project)
  const litProject = (e) => e.title === project || (skill && projectsWith(skill).includes(e))
  const chosen = experiments.find((e) => e.title === picked)
  const lit = (on) => (on ? ' is-lit' : '')

  return (
    <div className="panel">
      <div
        ref={map}
        className={`sky-map${project || skill ? ' is-picking' : ''}`}
        onPointerLeave={() => setPointed(null)}
      >
        <svg className="sky-lines" aria-hidden="true">
          {lines.map(({ skill: s, project: p, ...at }) => (
            <line key={s + p} {...at} className={lit(p === project || s === skill).trim()} />
          ))}
        </svg>
        <div className="sky-projects" role="group" aria-label="Light up the skills a project uses">
          {experiments.map((e) => (
            <button
              key={e.title}
              type="button"
              data-project={e.title}
              className={`sky-project${lit(litProject(e))}`}
              aria-pressed={picked === e.title}
              onClick={() => setPicked(picked === e.title ? null : e.title)}
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && setPointed({ project: e.title })}
              onPointerLeave={() => setPointed(null)}
            >
              {e.title}
            </button>
          ))}
        </div>
        <p className="sky-note">
          {chosen ? (
            <>
              {chosen.title} uses {usedBy(chosen).length} of these.{' '}
              <a href={`#project/${projectSlug(chosen)}`}>Read the case study</a>
            </>
          ) : (
            'The brighter the star, the more projects use it. Pick a project to see its constellation.'
          )}
        </p>
        {SIDES.map(([side, list]) => (
          <div key={side} className={`sky-side is-${side}`}>
            {list.map((g) => (
              <div key={g.group}>
                <h3>{g.group}</h3>
                <ul>
                  {g.items.map((name) => {
                    const projects = projectsWith(name)
                    return (
                      <li
                        key={name}
                        className={`sky-skill${lit(litSkill(name))}`}
                        style={{ '--n': projects.length }}
                        onPointerEnter={(ev) =>
                          ev.pointerType === 'mouse' && projects.length && setPointed({ skill: name })
                        }
                        onPointerLeave={() => setPointed(null)}
                      >
                        <span className="sky-star" data-star={name} aria-hidden="true" />
                        <span>
                          {name}
                          {projects.length > 0 && (
                            <span className="sr-only">, used in {projects.map((e) => e.title).join(', ')}</span>
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
