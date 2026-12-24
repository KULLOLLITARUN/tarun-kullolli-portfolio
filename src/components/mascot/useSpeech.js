import { useCallback, useEffect, useRef, useState } from 'react'
import { faceState } from '../../chat/faceState.js'
import { cueText, HELLO_KEY, HELLO_TEXT, helloWanted } from '../../kairoBubble.js'
import { isNarrow } from '../../theme.js'

const seenHello = () => {
  try {
    return localStorage.getItem(HELLO_KEY) === '1'
  } catch {
    return false // storage blocked
  }
}
const rememberHello = () => {
  try {
    localStorage.setItem(HELLO_KEY, '1')
  } catch {
    /* storage blocked */
  }
}

// Kairo's speech bubble: `say(text, ms)` shows a line, `say(null)` clears it. A first-time visitor
// gets a short hello, and the hero links and the chat box (data-kairo) each get one line, once.
export function useSpeech({ visible, reduce, kairo }) {
  const [text, setText] = useState(null)
  const timer = useRef(0)
  const speaking = useRef(false) // `text`, for the event handlers
  const [heard] = useState(() => new Set()) // cues already spoken
  const [reacted] = useState(() => new Set()) // cues Kairo already hopped or nodded at

  const say = useCallback((line, ms) => {
    clearTimeout(timer.current)
    speaking.current = !!line
    setText(line)
    if (line) timer.current = setTimeout(() => ((speaking.current = false), setText(null)), ms)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  // A question was sent (Chat.jsx): whatever Kairo was saying is over.
  useEffect(() => {
    const hush = () => say(null)
    window.addEventListener('kairo-asked', hush)
    return () => window.removeEventListener('kairo-asked', hush)
  }, [say])

  useEffect(() => {
    if (!visible || !helloWanted(window.location.search, seenHello(), isNarrow())) return
    // After Kairo has arrived and waved.
    const t = setTimeout(() => {
      say(HELLO_TEXT, 9000)
      rememberHello()
    }, 1500)
    return () => clearTimeout(t)
  }, [visible, say])

  useEffect(() => {
    if (!visible) return
    const onCue = (e) => {
      const el = e.target.closest?.('[data-kairo]')
      const id = el?.dataset.kairo
      if (!el || (id === 'chat' && e.type !== 'focusin')) return
      if (faceState.thinking || faceState.talking || faceState.mood > 0) return
      const line = cueText(id, heard)
      if (!reduce) {
        // A mouse or the keyboard holds its gaze until it leaves; a tap has no leaving.
        kairo.current?.lookAt(el, e.pointerType === 'touch' ? performance.now() + 2500 : Infinity)
        // Once each: moving over the link's child nodes fires this again, and the line may still be
        // waiting for a free bubble.
        if (line && !reacted.has(id)) {
          reacted.add(id)
          if (id === 'tour') kairo.current?.hop()
          if (id === 'chat') kairo.current?.nod()
        }
      }
      if (line && !speaking.current) {
        heard.add(id)
        say(line, 3500)
      }
    }
    const onCueEnd = (e) => {
      const el = e.target.closest?.('[data-kairo]')
      // Moving between children of the same element is not leaving it.
      if (el && !el.contains(e.relatedTarget)) kairo.current?.lookAway(el)
    }
    document.addEventListener('pointerover', onCue)
    document.addEventListener('focusin', onCue)
    document.addEventListener('pointerout', onCueEnd)
    document.addEventListener('focusout', onCueEnd)
    return () => {
      document.removeEventListener('pointerover', onCue)
      document.removeEventListener('focusin', onCue)
      document.removeEventListener('pointerout', onCueEnd)
      document.removeEventListener('focusout', onCueEnd)
    }
  }, [visible, reduce, kairo, say, heard, reacted])

  return [text, say]
}
