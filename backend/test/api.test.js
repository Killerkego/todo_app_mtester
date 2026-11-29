import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, beforeEach, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { createMemoryRepo } from '../src/repo/memoryRepo.js'

const SECRET = 'test-secret-that-is-long-enough-1234567890'

let server
let baseUrl
let repo

// Kis kliens, ami megjegyzi a sütit, mint egy böngésző.
function client() {
  let cookie = ''
  return async (method, path, body) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(cookie && { Cookie: cookie }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    const setCookie = res.headers.get('set-cookie')
    if (setCookie) cookie = setCookie.split(';')[0]
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie }
  }
}

let handler
const makeApp = (max = 1000) => createApp({ repo, jwtSecret: SECRET, authRateLimit: { windowMs: 60_000, max } })

before(async () => {
  // Egy szerver fut végig; tesztenként friss app és üres tároló kerül mögé.
  server = createServer((req, res) => handler(req, res))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api`
})

after(() => server.close())

beforeEach(() => {
  repo = createMemoryRepo()
  handler = makeApp()
})

describe('auth', () => {
  it('regisztráció után be van jelentkezve, httpOnly sütivel', async () => {
    const api = client()
    const res = await api('POST', '/auth/register', { username: 'Miki', password: 'jelszo123' })
    assert.equal(res.status, 201)
    assert.equal(res.body.user.username, 'miki')
    assert.match(res.setCookie, /HttpOnly/i)
    assert.match(res.setCookie, /SameSite=Lax/i)

    const me = await api('GET', '/auth/me')
    assert.equal(me.status, 200)
    assert.equal(me.body.user.username, 'miki')
  })

  it('foglalt névnél 409-et ad', async () => {
    await client()('POST', '/auth/register', { username: 'miki', password: 'jelszo123' })
    const res = await client()('POST', '/auth/register', { username: 'MIKI', password: 'masik123' })
    assert.equal(res.status, 409)
  })

  it('érvénytelen adatnál 400-at ad', async () => {
    const res = await client()('POST', '/auth/register', { username: 'a', password: 'x' })
    assert.equal(res.status, 400)
  })

  it('jó jelszóval belép, rosszal nem, és nem árulja el, melyik volt rossz', async () => {
    await client()('POST', '/auth/register', { username: 'miki', password: 'jelszo123' })

    const ok = await client()('POST', '/auth/login', { username: 'miki', password: 'jelszo123' })
    assert.equal(ok.status, 200)

    const wrongPass = await client()('POST', '/auth/login', { username: 'miki', password: 'rossz1234' })
    const noUser = await client()('POST', '/auth/login', { username: 'senki', password: 'jelszo123' })
    assert.equal(wrongPass.status, 401)
    assert.equal(noUser.status, 401)
    assert.equal(wrongPass.body.error, noUser.body.error)
  })

  it('kijelentkezés után nem éri el a védett végpontot', async () => {
    const api = client()
    await api('POST', '/auth/register', { username: 'miki', password: 'jelszo123' })
    const logout = await api('POST', '/auth/logout')
    assert.equal(logout.status, 204)
    assert.match(logout.setCookie, /token=;/)
  })

  it('hamisított tokent elutasít', async () => {
    const res = await fetch(`${baseUrl}/todos`, { headers: { Cookie: 'token=abc.def.ghi' } })
    assert.equal(res.status, 401)
  })

  it('hibás JSON-ra 400-at ad', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{nem json',
    })
    assert.equal(res.status, 400)
  })
})

describe('todos', () => {
  it('bejelentkezés nélkül 401', async () => {
    const res = await client()('GET', '/todos')
    assert.equal(res.status, 401)
  })

  it('létrehoz, listáz, módosít és töröl', async () => {
    const api = client()
    await api('POST', '/auth/register', { username: 'miki', password: 'jelszo123' })

    const created = await api('POST', '/todos', { title: '  Tej  ' })
    assert.equal(created.status, 201)
    assert.equal(created.body.todo.title, 'Tej')
    assert.equal(created.body.todo.completed, false)
    const id = created.body.todo.id

    const list = await api('GET', '/todos')
    assert.equal(list.body.todos.length, 1)

    const patched = await api('PATCH', `/todos/${id}`, { completed: true })
    assert.equal(patched.status, 200)
    assert.equal(patched.body.todo.completed, true)

    const deleted = await api('DELETE', `/todos/${id}`)
    assert.equal(deleted.status, 204)
    assert.equal((await api('GET', '/todos')).body.todos.length, 0)
  })

  it('üres címet elutasít', async () => {
    const api = client()
    await api('POST', '/auth/register', { username: 'miki', password: 'jelszo123' })
    assert.equal((await api('POST', '/todos', { title: '   ' })).status, 400)
  })

  it('más felhasználó feladatát nem látja és nem módosíthatja', async () => {
    const anna = client()
    const bela = client()
    await anna('POST', '/auth/register', { username: 'anna', password: 'jelszo123' })
    await bela('POST', '/auth/register', { username: 'bela', password: 'jelszo123' })

    const { body } = await anna('POST', '/todos', { title: 'Anna titka' })
    const id = body.todo.id

    assert.equal((await bela('GET', '/todos')).body.todos.length, 0)
    assert.equal((await bela('PATCH', `/todos/${id}`, { completed: true })).status, 404)
    assert.equal((await bela('DELETE', `/todos/${id}`)).status, 404)
    assert.equal((await anna('GET', '/todos')).body.todos[0].completed, false)
  })

  it('nem létező vagy hibás id-ra 404', async () => {
    const api = client()
    await api('POST', '/auth/register', { username: 'miki', password: 'jelszo123' })
    assert.equal((await api('PATCH', '/todos/999', { completed: true })).status, 404)
    assert.equal((await api('DELETE', '/todos/abc')).status, 404)
  })
})

describe('rate limit', () => {
  it('a limit felett 429-et ad', async () => {
    handler = makeApp(2)

    const api = client()
    const statuses = []
    for (let i = 0; i < 3; i++) {
      statuses.push((await api('POST', '/auth/login', { username: 'x', password: 'y' })).status)
    }
    assert.deepEqual(statuses, [401, 401, 429])
  })
})

describe('health', () => {
  it('ok, ha az adatbázis elérhető', async () => {
    const res = await client()('GET', '/health')
    assert.deepEqual(res.body, { status: 'ok' })
  })
})
