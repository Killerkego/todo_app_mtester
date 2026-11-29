import { useRef, useState, type KeyboardEvent } from 'react'
import type { Todo } from '../types'

type Props = {
  todo: Todo
  onToggle: (todo: Todo) => void
  onDelete: (todo: Todo) => void
  onRename: (todo: Todo, title: string) => void
}

export function TodoItem({ todo, onToggle, onDelete, onRename }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(todo.title)
  // Enter/Escape után a mező eltűnése blur eseményt is kiválthat; így csak egyszer zárjuk le a szerkesztést.
  const finished = useRef(false)

  function startEditing() {
    finished.current = false
    setDraft(todo.title)
    setEditing(true)
  }

  function finish(save: boolean) {
    if (finished.current) return
    finished.current = true
    setEditing(false)
    const title = draft.trim()
    if (save && title && title !== todo.title) onRename(todo, title)
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') finish(true)
    if (event.key === 'Escape') finish(false)
  }

  return (
    <li className={`todo${todo.completed ? ' done' : ''}`}>
      <input
        type="checkbox"
        className="check"
        checked={todo.completed}
        onChange={() => onToggle(todo)}
        aria-label={`${todo.title} kész`}
      />

      {editing ? (
        <input
          className="edit"
          value={draft}
          maxLength={200}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={() => finish(true)}
          aria-label="Feladat szerkesztése"
        />
      ) : (
        <span className="title" onDoubleClick={startEditing}>
          {todo.title}
        </span>
      )}

      {!editing && (
        <div className="actions">
          <button type="button" className="icon" onClick={startEditing} aria-label={`${todo.title} szerkesztése`}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M13.6 3.4a2 2 0 0 1 2.8 2.8L7 15.6 3.5 16.5l.9-3.5z" />
            </svg>
          </button>
          <button type="button" className="icon danger" onClick={() => onDelete(todo)} aria-label={`${todo.title} törlése`}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
      )}
    </li>
  )
}
