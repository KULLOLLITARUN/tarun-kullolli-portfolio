import { describe, expect, it } from 'vitest'
import { menuItems } from '../src/chat/menu.js'

const labels = (questions, typed) => menuItems(questions, typed).map((i) => i.label)
const QS = ['Tell me about Markpull', 'What are his skills?', 'What does he do now?', 'A fourth one']

describe('the chat menu', () => {
  it('has three questions, then the actions', () => {
    const all = [...QS.slice(0, 3), 'Take the tour', 'Download resume', 'Copy email address']
    expect(labels(QS)).toEqual(all)
    expect(labels(QS, '/')).toEqual(all)
  })

  it('narrows to what is typed after the slash', () => {
    expect(labels(QS, '/res')).toEqual(['Download resume'])
    expect(labels(QS, '/TOUR')).toEqual(['Take the tour'])
    expect(labels(QS, '/mark')).toEqual(['Tell me about Markpull'])
    expect(labels(QS, '/zzz')).toEqual([])
  })

  it('puts the shortcut being typed first', () => {
    expect(labels(['What does he email about?'], '/em')[0]).toBe('Copy email address')
  })
})
