import { DuplicateUserError } from './pgRepo.js'

// Memóriában tartott tároló a unit tesztekhez; ugyanazt az interfészt adja, mint a pgRepo.
export function createMemoryRepo() {
  const users = []
  const todos = []
  let nextUserId = 1
  let nextTodoId = 1

  const publicTodo = ({ id, title, completed, createdAt }) => ({ id, title, completed, createdAt })

  return {
    async createUser(username, passwordHash) {
      if (users.some((u) => u.username === username)) throw new DuplicateUserError(username)
      const user = { id: nextUserId++, username, passwordHash }
      users.push(user)
      return { id: user.id, username }
    },
    async findUserByUsername(username) {
      return users.find((u) => u.username === username) ?? null
    },
    async findUserById(id) {
      const user = users.find((u) => u.id === id)
      return user ? { id: user.id, username: user.username } : null
    },
    async listTodos(userId) {
      return todos
        .filter((t) => t.userId === userId)
        .sort((a, b) => b.id - a.id)
        .map(publicTodo)
    },
    async createTodo(userId, title) {
      const todo = { id: nextTodoId++, userId, title, completed: false, createdAt: new Date().toISOString() }
      todos.push(todo)
      return publicTodo(todo)
    },
    async updateTodo(userId, id, patch) {
      const todo = todos.find((t) => t.id === id && t.userId === userId)
      if (!todo) return null
      Object.assign(todo, patch)
      return publicTodo(todo)
    },
    async deleteTodo(userId, id) {
      const index = todos.findIndex((t) => t.id === id && t.userId === userId)
      if (index === -1) return false
      todos.splice(index, 1)
      return true
    },
    async ping() {},
  }
}
