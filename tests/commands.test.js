// Kairo's page actions: only listed commands run, and only when the visitor asks for an action.
import { describe as group, expect, it } from 'vitest'
import { asAction, asksToAct, check, describe, detect, dropAnnouncement, readTag } from '../src/chat/commands.js'
import { experiments } from '../src/data.js'
import { projectSlug } from '../src/projectSlug.js'

const slugs = experiments.map(projectSlug)
const withDemo = experiments.find((e) => e.demo)

group('the live model’s tag', () => {
  it('is read and removed from the start of the reply', () => {
    expect(readTag(`[do:results ${slugs[0]}] Opening it at its results.`)).toEqual({
      command: { do: 'results', arg: slugs[0] },
      text: 'Opening it at its results.',
    })
    expect(readTag('[do:tour] Here we go.').command).toEqual({ do: 'tour', arg: undefined })
  })

  it('is only a tag at the very start', () => {
    expect(readTag('Sure. [do:tour]').command).toBeNull()
    expect(readTag('No tag here').command).toBeNull()
  })

  it('runs only commands on the list, with real projects, sections and colours', () => {
    for (const s of slugs) expect(check({ do: 'open', arg: s })).toEqual({ do: 'open', arg: s })
    expect(check({ do: 'open', arg: 'not-a-project' })).toBeNull()
    expect(check({ do: 'delete', arg: slugs[0] })).toBeNull()
    expect(check({ do: 'section', arg: 'skills' })).toEqual({ do: 'section', arg: 'skills' })
    expect(check({ do: 'section', arg: 'admin' })).toBeNull()
    expect(check({ do: 'theme', arg: 'aurora' })).toEqual({ do: 'theme', arg: 'aurora' })
    expect(check({ do: 'theme', arg: 'day' })).toBeNull() // Day is a phone-only theme
    expect(check(null)).toBeNull()
  })

  it('opens a project without a walk-through instead of failing', () => {
    expect(check({ do: 'walkthrough', arg: projectSlug(withDemo) }).do).toBe('walkthrough')
    // Every project has one at the moment, so take one away for this check.
    const { demo } = withDemo
    delete withDemo.demo
    try {
      expect(check({ do: 'walkthrough', arg: projectSlug(withDemo) })).toEqual({
        do: 'open',
        arg: projectSlug(withDemo),
      })
    } finally {
      withDemo.demo = demo
    }
  })
})

group('a question answered as if it were a request', () => {
  it('loses the sentence that says something is opening', () => {
    expect(dropAnnouncement('Opening Archiva case study.')).toBe('')
    expect(dropAnnouncement('Opening the Archi')).toBe('') // still arriving
    expect(dropAnnouncement('Opening Archiva. It answers questions about a PDF.')).toBe(
      'It answers questions about a PDF.',
    )
    for (const c of [
      { do: 'open', arg: slugs[0] },
      { do: 'results', arg: slugs[0] },
      { do: 'section', arg: 'work' },
    ])
      expect(dropAnnouncement(describe(c))).toBe('')
  })

  it('keeps a real answer', () => {
    for (const t of ['Archiva answers questions about a PDF.', 'Starting in 2024, he worked on APIs.'])
      expect(dropAnnouncement(t)).toBe(t)
  })
})

group('the request-word guard', () => {
  it('lets requests through', () => {
    for (const q of [
      `Open ${experiments[0].title}`,
      'show me his skills',
      'take me to contact',
      'start the tour',
      'copy his email',
      'switch to recruiter mode',
      'can I see the results?',
    ])
      expect(asksToAct(q), q).toBe(true)
  })

  it('keeps questions as questions', () => {
    for (const q of [
      `Tell me about ${experiments[0].title}`,
      'What are his skills?',
      'Is he open to work?',
      'Is he open for new roles?',
      'Where does he work now?',
    ])
      expect(asksToAct(q), q).toBe(false)
  })
})

group('offline recognition', () => {
  const e = experiments[0]
  const slug = projectSlug(e)

  it('finds the project and the part asked for', () => {
    expect(detect(`open ${e.title}`)).toEqual({ do: 'open', arg: slug })
    expect(detect(`show me ${e.title} results`)).toEqual({ do: 'results', arg: slug })
    for (const q of [
      `play how ${withDemo.title} works`,
      `show me how ${withDemo.title} works`,
      `show me how does ${withDemo.title} work`,
      `${withDemo.title} walkthrough`,
    ])
      expect(detect(q), q).toEqual({ do: 'walkthrough', arg: projectSlug(withDemo) })
  })

  it('finds sections, the tour, recruiter mode, email and colours', () => {
    expect(detect('take me to his skills')).toEqual({ do: 'section', arg: 'skills' })
    expect(detect('go to contact')).toEqual({ do: 'section', arg: 'contact' })
    expect(detect('show me his career timeline')).toEqual({ do: 'section', arg: 'career' })
    expect(detect('start the tour')).toEqual({ do: 'tour' })
    expect(detect('switch to recruiter mode')).toEqual({ do: 'recruiter' })
    expect(detect('copy his email')).toEqual({ do: 'email' })
    expect(detect('change the colours to aurora')).toEqual({ do: 'theme', arg: 'aurora' })
  })

  it('finds nothing in plain conversation', () => {
    expect(detect('hello there')).toBeNull()
    expect(detect('what is his phone number')).toBeNull()
  })
})

group('what Kairo says and offers', () => {
  it('says what it is doing, naming the project', () => {
    expect(describe({ do: 'open', arg: slugs[0] })).toContain(experiments[0].title)
    expect(describe({ do: 'section', arg: 'contact' })).toBe('Taking you to Contact.')
    for (const c of [{ do: 'tour' }, { do: 'recruiter' }, { do: 'email' }, { do: 'theme', arg: 'aurora' }])
      expect(describe(c)).not.toBe('')
  })

  it('offers the same command as a button, labelled like the existing ones', () => {
    expect(asAction({ do: 'open', arg: slugs[0] }).label).toBe(`Open ${experiments[0].title} case study`)
    expect(asAction({ do: 'tour' }).label).toBe('Start the tour')
  })
})
