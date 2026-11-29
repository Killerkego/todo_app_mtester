import cookieParser from 'cookie-parser'
import express from 'express'
import { COOKIE_NAME, cookieOptions, hashPassword, requireAuth, signToken, verifyPassword } from './auth.js'
import { rateLimit } from './rateLimit.js'
import { DuplicateUserError } from './repo/pgRepo.js'
import { parseId, validateCredentials, validateTitle, validateTodoPatch } from './validation.js'

export function createApp({ repo, jwtSecret, cookieSecure = false, authRateLimit = { windowMs: 15 * 60_000, max: 20 } }) {
  if (!jwtSecret) throw new Error('jwtSecret kötelező')

  const app = express()
  // A kérés az NPM-en és a frontend Nginx-én át érkezik: a privát hálózati proxyknak hiszünk.
  app.set('trust proxy', 'loopback, uniquelocal')
  app.disable('x-powered-by')
  app.use(express.json({ limit: '10kb' }))
  app.use(cookieParser())

  const api = express.Router()
  const auth = requireAuth(jwtSecret)
  const limiter = rateLimit(authRateLimit)

  const startSession = (res, user) => {
    res.cookie(COOKIE_NAME, signToken(user, jwtSecret), cookieOptions(cookieSecure))
  }

  api.get('/health', async (_req, res) => {
    try {
      await repo.ping()
      res.json({ status: 'ok' })
    } catch {
      res.status(503).json({ status: 'db-unavailable' })
    }
  })

  api.post('/auth/register', limiter, async (req, res) => {
    const { value, error } = validateCredentials(req.body)
    if (error) return res.status(400).json({ error })

    try {
      const user = await repo.createUser(value.username, await hashPassword(value.password))
      startSession(res, user)
      res.status(201).json({ user })
    } catch (err) {
      if (err instanceof DuplicateUserError) {
        return res.status(409).json({ error: 'Ez a felhasználónév már foglalt.' })
      }
      throw err
    }
  })

  api.post('/auth/login', limiter, async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    const found = username ? await repo.findUserByUsername(username) : null
    const ok = await verifyPassword(password, found?.passwordHash)
    if (!found || !ok) return res.status(401).json({ error: 'Hibás felhasználónév vagy jelszó.' })

    const user = { id: found.id, username: found.username }
    startSession(res, user)
    res.json({ user })
  })

  api.post('/auth/logout', (_req, res) => {
    const { maxAge: _maxAge, ...options } = cookieOptions(cookieSecure)
    res.clearCookie(COOKIE_NAME, options)
    res.status(204).end()
  })

  api.get('/auth/me', auth, async (req, res) => {
    const user = await repo.findUserById(req.user.id)
    if (!user) return res.status(401).json({ error: 'Bejelentkezés szükséges.' })
    res.json({ user })
  })

  api.get('/todos', auth, async (req, res) => {
    res.json({ todos: await repo.listTodos(req.user.id) })
  })

  api.post('/todos', auth, async (req, res) => {
    const { value, error } = validateTitle(req.body?.title)
    if (error) return res.status(400).json({ error })
    res.status(201).json({ todo: await repo.createTodo(req.user.id, value) })
  })

  api.patch('/todos/:id', auth, async (req, res) => {
    const id = parseId(req.params.id)
    if (!id) return res.status(404).json({ error: 'Nincs ilyen feladat.' })
    const { value, error } = validateTodoPatch(req.body)
    if (error) return res.status(400).json({ error })

    const todo = await repo.updateTodo(req.user.id, id, value)
    if (!todo) return res.status(404).json({ error: 'Nincs ilyen feladat.' })
    res.json({ todo })
  })

  api.delete('/todos/:id', auth, async (req, res) => {
    const id = parseId(req.params.id)
    const deleted = id ? await repo.deleteTodo(req.user.id, id) : false
    if (!deleted) return res.status(404).json({ error: 'Nincs ilyen feladat.' })
    res.status(204).end()
  })

  api.use((_req, res) => res.status(404).json({ error: 'Nem található.' }))

  app.use('/api', api)

  // Express 5: az async route-ok hibái ide futnak be.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Hibás JSON.' })
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Túl nagy kérés.' })
    console.error(err)
    res.status(500).json({ error: 'Szerverhiba.' })
  })

  return app
}
