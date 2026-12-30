import { describe, expect, it } from 'vitest'
import { answer, GREETING } from '../src/chat/engine.js'
import { sourceOf } from '../src/chat/source.js'

const label = (text) => sourceOf(text)?.label

describe('where an answer comes from', () => {
  it('is the project it names, at its results when it quotes one', () => {
    expect(sourceOf('Archiva answers only from your documents.')).toEqual({
      label: 'Archiva',
      command: { do: 'open', arg: 'archiva' },
    })
    for (const n of ['1,272', '1272'])
      expect(sourceOf(`Archiva has ${n} tests.`).command).toEqual({ do: 'results', arg: 'archiva' })
  })

  it('is Work for several projects, Career for a job and Skills for a skill', () => {
    expect(label('He built Archiva and Markpull at home, and works at Quintesys.')).toBe('Work')
    expect(label('He is an AI Engineer at Quintesys Pvt. Ltd since July 2025.')).toBe('Career')
    expect(label('Yes, he uses React and JavaScript.')).toBe('Skills')
    // A real answer: titles only, with the model's long hyphen.
    expect(label('He was a Full‑Stack Developer Intern from June 2024.')).toBe('Career')
  })

  it('is nothing when the resume does not say, or the answer is not about him', () => {
    expect(sourceOf('Kubernetes isn’t on his resume. He does know Python.')).toBeNull()
    expect(sourceOf('I can express that more simply.')).toBeNull()
    expect(sourceOf(GREETING)).toBeNull()
    for (const q of ['What can I do here?', 'How can I contact him?', 'What is the capital of France?'])
      expect(sourceOf(answer(q).text)).toBeNull()
  })

  it('works for the offline answers', () => {
    const of = (q) => label(answer(q).text)
    expect(of('What does he do now?')).toBe('Career')
    expect(of('What projects has he built?')).toBe('Work')
    for (const q of ['What are his skills?', 'What is his degree?', 'Any certifications?']) expect(of(q)).toBe('Skills')
  })
})
