// The chat's "/" menu (ChatMenu.jsx): suggested questions first, then things the site can do.
import { profile } from '../data.js'

const DO = [
  { label: 'Take the tour', slash: '/tour', command: { do: 'tour' } },
  { label: 'Download resume', slash: '/resume', download: profile.resume },
  { label: 'Copy email address', slash: '/email', command: { do: 'email' } },
]

// The rows for what is typed in the chat box. '/res' leaves what has a word starting with "res";
// anything that does not start with '/' leaves them all (the menu was opened with its button).
export function menuItems(questions, typed = '') {
  const all = [...questions.slice(0, 3).map((label) => ({ label })), ...DO]
  const q = typed.startsWith('/') ? typed.slice(1).trim().toLowerCase() : ''
  if (!q) return all
  // A shortcut being typed comes before rows that only contain the letters.
  const isShortcut = ({ slash }) => !!slash?.startsWith(`/${q}`)
  return all
    .filter((item) => isShortcut(item) || ` ${item.label.toLowerCase()}`.includes(` ${q}`))
    .sort((a, b) => isShortcut(b) - isShortcut(a))
}
