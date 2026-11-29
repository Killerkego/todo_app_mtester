import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../api'
import { filterTodos, remainingLabel } from '../todoUtils'
import type { Todo, TodoFilter, User } from '../types'
import { TodoItem } from './TodoItem'

type Props = {
  user: User
  onLogout: () => void
  onSessionExpired: () => void
}

const FILTERS: { value: TodoFilter; label: string }[] = [
  { value: 'all', label: 'Összes' },
  { value: 'active', label: 'Aktív' },
  { value: 'completed', label: 'Kész' },
]

export function TodoPage({ user, onLogout, onSessionExpired }: Props) {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<TodoFilter>('all')
  const [title, setTitle] = useState('')

  const fail = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) return onSessionExpired()
      setError(err instanceof Error ? err.message : 'Ismeretlen hiba.')
    },
    [onSessionExpired],
  )

  useEffect(() => {
    let cancelled = false
    api
      .listTodos()
      .then((list) => !cancelled && setTodos(list))
      .catch((err) => !cancelled && fail(err))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [fail])

  async function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    setError(null)
    try {
      const todo = await api.createTodo(trimmed)
      setTodos((list) => [todo, ...list])
      setTitle('')
    } catch (err) {
      fail(err)
    }
  }

  // Optimista frissítés: azonnal látszik a változás, hiba esetén visszaáll.
  async function patchTodo(todo: Todo, patch: Partial<Pick<Todo, 'title' | 'completed'>>) {
    setError(null)
    setTodos((list) => list.map((t) => (t.id === todo.id ? { ...t, ...patch } : t)))
    try {
      await api.updateTodo(todo.id, patch)
    } catch (err) {
      setTodos((list) => list.map((t) => (t.id === todo.id ? todo : t)))
      fail(err)
    }
  }

  async function removeTodo(todo: Todo) {
    setError(null)
    setTodos((list) => list.filter((t) => t.id !== todo.id))
    try {
      await api.deleteTodo(todo.id)
    } catch (err) {
      setTodos((list) => [...list, todo].sort((a, b) => b.id - a.id))
      fail(err)
    }
  }

  async function clearCompleted() {
    const done = todos.filter((t) => t.completed)
    await Promise.all(done.map((t) => removeTodo(t)))
  }

  const visible = filterTodos(todos, filter)
  const hasCompleted = todos.some((t) => t.completed)

  return (
    <section className="card todos">
      <header className="topbar">
        <div>
          <p className="eyebrow">Szia, {user.username}</p>
          <h1>Teendők</h1>
        </div>
        <button type="button" className="ghost" onClick={onLogout}>
          Kijelentkezés
        </button>
      </header>

      <form className="add" onSubmit={addTodo}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Mit kell megcsinálni?"
          aria-label="Új feladat"
          maxLength={200}
        />
        <button type="submit" className="primary" disabled={!title.trim()}>
          Hozzáadás
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="toolbar">
        <span className="muted" aria-live="polite">
          {loading ? 'Betöltés…' : remainingLabel(todos)}
        </span>
        <div className="filters" role="group" aria-label="Szűrés">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={filter === f.value ? 'chip active' : 'chip'}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {!loading && visible.length === 0 ? (
        <p className="empty">
          {todos.length === 0 ? 'Az első feladatot fent tudod felvenni.' : 'Ebben a nézetben nincs feladat.'}
        </p>
      ) : (
        <ul className="list" aria-label="Feladatok">
          {visible.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={(t) => patchTodo(t, { completed: !t.completed })}
              onRename={(t, newTitle) => patchTodo(t, { title: newTitle })}
              onDelete={removeTodo}
            />
          ))}
        </ul>
      )}

      {hasCompleted && (
        <footer className="footer">
          <button type="button" className="link" onClick={clearCompleted}>
            Kész feladatok törlése
          </button>
        </footer>
      )}
    </section>
  )
}
