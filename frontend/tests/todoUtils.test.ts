import { filterTodos, remainingLabel } from '../src/todoUtils'
import type { Todo } from '../src/types'

const todo = (id: number, completed: boolean): Todo => ({
  id,
  title: `Feladat ${id}`,
  completed,
  createdAt: '2026-11-29T10:00:00.000Z',
})

const todos = [todo(1, false), todo(2, true), todo(3, false)]

describe('filterTodos', () => {
  it('returns every todo for "all"', () => {
    expect(filterTodos(todos, 'all')).toHaveLength(3)
  })

  it('returns only open todos for "active"', () => {
    expect(filterTodos(todos, 'active').map((t) => t.id)).toEqual([1, 3])
  })

  it('returns only finished todos for "completed"', () => {
    expect(filterTodos(todos, 'completed').map((t) => t.id)).toEqual([2])
  })
})

describe('remainingLabel', () => {
  it('counts the open todos', () => {
    expect(remainingLabel(todos)).toBe('2 hátralévő feladat')
  })

  it('handles the empty and the all-done list', () => {
    expect(remainingLabel([])).toBe('Még nincs feladat')
    expect(remainingLabel([todo(1, true)])).toBe('Minden kész')
  })
})
