import { useLayoutEffect, useRef, useState } from 'react'
import { experiments, projectsWith, skills } from '../data.js'
import { projectSlug } from '../projectSlug.js'

// In each group the skills a project shows come first; the others have a hollow star and no lines.
const shown = (name) => projectsWith(name).length > 0
const groups = skills.map((g) => ({
  ...g,
  items: [...g.items.filter(shown), ...g.items.filter((name) => !shown(name))],
}))
// The first and last groups on the left of the projects, the others on the right: about as many on each side.
const SIDES = [
  ['left', [groups[0], ...groups.slice(1).slice(-1)]],
  ['right', groups.slice(1, -1)],
]
const all = groups.flatMap((g) => g.items)
const usedBy = (project) => all.filter((name) => projectsWith(name).includes(project))
const pairs = all.flatMap((name) => projectsWith(name).map((e) => [name, e.title]))
const PORT = 7 // px between the ends of two lines on a project's edge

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
      const ends = pairs.map(([skill, project]) => {
        const a = stars.get(skill).getBoundingClientRect()
        const b = projects.get(project).getBoundingClientRect()
        const left = a.left < b.left
        return {
          skill,
          project,
          left,
          x1: a.left + a.width / 2 - o.left,
          y1: a.top + a.height / 2 - o.top,
          x2: (left ? b.left : b.right) - o.left,
          y2: b.top + b.height / 2 - o.top,
        }
      })
      // Each line meets the project's edge at its own point, in the order of the stars.
      setLines(
        ends.map((l) => {
          const same = ends.filter((m) => m.project === l.project && m.left === l.left).sort((m, n) => m.y1 - n.y1)
          const y2 = l.y2 + (same.indexOf(l) - (same.length - 1) / 2) * PORT
          const mid = (l.x1 + l.x2) / 2
          return { ...l, d: `M${l.x1} ${l.y1}C${mid} ${l.y1} ${mid} ${y2} ${l.x2} ${y2}` }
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
          {lines.map(({ skill: s, project: p, d }) => (
            <path key={s + p} d={d} className={lit(p === project || s === skill).trim()} />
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
              {chosen.title} uses {usedBy(chosen).length} of these skills.{' '}
              <a href={`#project/${projectSlug(chosen)}`}>Read the case study</a>
            </>
          ) : (
            'The brighter the star, the more projects use it. Hollow stars are other skills I have. Pick a project to see the skills behind it.'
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
                        className={`sky-skill${shown(name) ? '' : ' is-hollow'}${lit(litSkill(name))}`}
                        style={{ '--n': projects.length }}
                        onPointerEnter={(ev) =>
                          ev.pointerType === 'mouse' && shown(name) && setPointed({ skill: name })
                        }
                        onPointerLeave={() => setPointed(null)}
                      >
                        <span className="sky-star" data-star={name} aria-hidden="true" />
                        <span>
                          {name}
                          {shown(name) && (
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
