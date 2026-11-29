import type { Todo, TodoFilter } from './types'

export function filterTodos(todos: Todo[], filter: TodoFilter): Todo[] {
  if (filter === 'active') return todos.filter((t) => !t.completed)
  if (filter === 'completed') return todos.filter((t) => t.completed)
  return todos
}

export function remainingLabel(todos: Todo[]): string {
  const remaining = todos.filter((t) => !t.completed).length
  if (todos.length === 0) return 'Még nincs feladat'
  if (remaining === 0) return 'Minden kész'
  return `${remaining} hátralévő feladat`
}
