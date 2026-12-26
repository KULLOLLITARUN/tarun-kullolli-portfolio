import { useSyncExternalStore } from 'react'

// Whether a case study is open. Its title is then the page's main heading, in place of the name (Hero.jsx):
// search engines read /work/<slug> as a page about the project, not as a copy of the home page.
let open = false
const listeners = new Set()

export function setCaseStudyOpen(value) {
  open = value
  for (const tell of listeners) tell()
}

const subscribe = (tell) => {
  listeners.add(tell)
  return () => listeners.delete(tell)
}
export const useCaseStudyOpen = () => useSyncExternalStore(subscribe, () => open)
