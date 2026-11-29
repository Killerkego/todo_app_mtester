export type User = {
  id: number
  username: string
}

export type Todo = {
  id: number
  title: string
  completed: boolean
  createdAt: string
}

export type TodoFilter = 'all' | 'active' | 'completed'

export type AuthMode = 'login' | 'register'
