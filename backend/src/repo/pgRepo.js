import { readFile } from 'node:fs/promises'

const TODO_COLUMNS = 'id, title, completed, created_at AS "createdAt"'

export class DuplicateUserError extends Error {}

export async function migrate(pool) {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  // Több példány egyidejű indulásakor se fusson kétszer párhuzamosan.
  const client = await pool.connect()
  try {
    await client.query('SELECT pg_advisory_lock(42)')
    await client.query(sql)
  } finally {
    await client.query('SELECT pg_advisory_unlock(42)').catch(() => {})
    client.release()
  }
}

export function createPgRepo(pool) {
  return {
    async createUser(username, passwordHash) {
      try {
        const { rows } = await pool.query(
          'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username',
          [username, passwordHash],
        )
        return rows[0]
      } catch (err) {
        if (err.code === '23505') throw new DuplicateUserError(username)
        throw err
      }
    },

    async findUserByUsername(username) {
      const { rows } = await pool.query(
        'SELECT id, username, password_hash AS "passwordHash" FROM users WHERE username = $1',
        [username],
      )
      return rows[0] ?? null
    },

    async findUserById(id) {
      const { rows } = await pool.query('SELECT id, username FROM users WHERE id = $1', [id])
      return rows[0] ?? null
    },

    async listTodos(userId) {
      const { rows } = await pool.query(
        `SELECT ${TODO_COLUMNS} FROM todos WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
        [userId],
      )
      return rows
    },

    async createTodo(userId, title) {
      const { rows } = await pool.query(
        `INSERT INTO todos (user_id, title) VALUES ($1, $2) RETURNING ${TODO_COLUMNS}`,
        [userId, title],
      )
      return rows[0]
    },

    async updateTodo(userId, id, patch) {
      const { rows } = await pool.query(
        `UPDATE todos
            SET title = COALESCE($3, title),
                completed = COALESCE($4, completed)
          WHERE id = $1 AND user_id = $2
          RETURNING ${TODO_COLUMNS}`,
        [id, userId, patch.title ?? null, patch.completed ?? null],
      )
      return rows[0] ?? null
    },

    async deleteTodo(userId, id) {
      const { rowCount } = await pool.query('DELETE FROM todos WHERE id = $1 AND user_id = $2', [id, userId])
      return rowCount > 0
    },

    async ping() {
      await pool.query('SELECT 1')
    },
  }
}
