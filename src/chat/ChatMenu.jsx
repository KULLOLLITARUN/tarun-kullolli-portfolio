// The list the "/" button opens above the chat box. The keyboard stays in the box (Chat.jsx moves
// `active` with the arrow keys and picks it with Enter), as in the command palette.
export default function ChatMenu({ items, active, onActive, onPick }) {
  return (
    <ul id="chat-menu" className="chat-menu" role="listbox" aria-label="Suggestions" data-lenis-prevent>
      {items.length === 0 && (
        <li className="chat-menu-none" role="option" aria-selected="false" aria-disabled="true">
          Nothing matches. Delete the / to ask a question.
        </li>
      )}
      {items.map((item, i) => (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events
        <li
          key={item.label}
          id={`chat-menu-${i}`}
          role="option"
          aria-selected={i === active}
          className={item.slash && i > 0 && !items[i - 1].slash ? 'is-first-action' : undefined}
          onMouseMove={() => onActive(i)}
          onClick={() => onPick(item)}
        >
          <span>{item.label}</span>
          {item.slash && <span className="chat-menu-slash">{item.slash}</span>}
        </li>
      ))}
    </ul>
  )
}
