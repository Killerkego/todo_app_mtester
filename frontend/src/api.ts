import type { Todo, User } from './types'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'A szerver nem érhető el. Ellenőrizd a kapcsolatot.')
  }

  if (res.status === 204) return undefined as T

  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Váratlan hiba (${res.status}).`)
  return data as T
}

export const api = {
  me: () => request<{ user: User }>('GET', '/auth/me').then((r) => r.user),
  login: (username: string, password: string) =>
    request<{ user: User }>('POST', '/auth/login', { username, password }).then((r) => r.user),
  register: (username: string, password: string) =>
    request<{ user: User }>('POST', '/auth/register', { username, password }).then((r) => r.user),
  logout: () => request<void>('POST', '/auth/logout'),

  listTodos: () => request<{ todos: Todo[] }>('GET', '/todos').then((r) => r.todos),
  createTodo: (title: string) => request<{ todo: Todo }>('POST', '/todos', { title }).then((r) => r.todo),
  updateTodo: (id: number, patch: Partial<Pick<Todo, 'title' | 'completed'>>) =>
    request<{ todo: Todo }>('PATCH', `/todos/${id}`, patch).then((r) => r.todo),
  deleteTodo: (id: number) => request<void>('DELETE', `/todos/${id}`),
}
