// Integrációs teszt: a valódi SQL-t futtatja egy valódi PostgreSQL ellen.
// Csak akkor fut, ha meg van adva DATABASE_URL (a CI-ban egy postgres service adja); máskor kihagyja.
//   DATABASE_URL=postgres://todo:todo@localhost:5432/todo yarn test:unit
//
// Nem töröl táblát és nem ürít adatbázist: minden futás egyedi nevű felhasználókat hoz létre,
// és a végén csak azokat törli (a todók a CASCADE miatt velük együtt mennek).
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

const DATABASE_URL = process.env.DATABASE_URL
const RUN = `it${Date.now()}`

describe('pgRepo (PostgreSQL)', { skip: !DATABASE_URL && 'DATABASE_URL nincs megadva' }, () => {
  let pool
  let repo
  let DuplicateUserError

  const name = (suffix) => `${RUN}_${suffix}`

  before(async () => {
    const { default: pg } = await import('pg')
    const mod = await import('../src/repo/pgRepo.js')
    DuplicateUserError = mod.DuplicateUserError
    pool = new pg.Pool({ connectionString: DATABASE_URL })
    await mod.migrate(pool)
    repo = mod.createPgRepo(pool)
  })

  after(async () => {
    if (!pool) return
    await pool.query('DELETE FROM users WHERE username LIKE $1', [`${RUN}\\_%`])
    await pool.end()
  })

  it('a migráció többször is lefut hiba nélkül', async () => {
    const { migrate } = await import('../src/repo/pgRepo.js')
    await migrate(pool)
    await migrate(pool)
  })

  it('felhasználót hoz létre és visszakeresi', async () => {
    const created = await repo.createUser(name('anna'), 'hash-anna')
    assert.equal(created.username, name('anna'))
    assert.ok(Number.isInteger(created.id))

    const byName = await repo.findUserByUsername(name('anna'))
    assert.equal(byName.id, created.id)
    assert.equal(byName.passwordHash, 'hash-anna')

    const byId = await repo.findUserById(created.id)
    assert.deepEqual(byId, { id: created.id, username: name('anna') })
    assert.equal(byId.passwordHash, undefined, 'a jelszó-hash nem szivároghat ki')
  })

  it('foglalt névnél DuplicateUserError-t dob', async () => {
    await repo.createUser(name('dup'), 'h1')
    await assert.rejects(repo.createUser(name('dup'), 'h2'), DuplicateUserError)
  })

  it('nem létező felhasználóra null-t ad', async () => {
    assert.equal(await repo.findUserByUsername(name('senki')), null)
    assert.equal(await repo.findUserById(2147483647), null)
  })

  it('todót hoz létre alapértékekkel, és a legújabbat adja elsőnek', async () => {
    const user = await repo.createUser(name('lista'), 'h')
    const first = await repo.createTodo(user.id, 'Első')
    const second = await repo.createTodo(user.id, 'Második')

    assert.equal(first.completed, false)
    assert.ok(first.createdAt instanceof Date)
    assert.deepEqual(Object.keys(first).sort(), ['completed', 'createdAt', 'id', 'title'])

    const list = await repo.listTodos(user.id)
    assert.deepEqual(
      list.map((t) => t.id),
      [second.id, first.id],
    )
  })

  it('csak a megadott mezőt módosítja (COALESCE)', async () => {
    const user = await repo.createUser(name('patch'), 'h')
    const todo = await repo.createTodo(user.id, 'Eredeti')

    const done = await repo.updateTodo(user.id, todo.id, { completed: true })
    assert.equal(done.completed, true)
    assert.equal(done.title, 'Eredeti')

    const renamed = await repo.updateTodo(user.id, todo.id, { title: 'Új cím' })
    assert.equal(renamed.title, 'Új cím')
    assert.equal(renamed.completed, true, 'a korábbi completed érték megmarad')
  })

  it('más felhasználó todóját nem látja, nem módosítja és nem törli', async () => {
    const anna = await repo.createUser(name('priv_a'), 'h')
    const bela = await repo.createUser(name('priv_b'), 'h')
    const todo = await repo.createTodo(anna.id, 'Anna titka')

    assert.deepEqual(await repo.listTodos(bela.id), [])
    assert.equal(await repo.updateTodo(bela.id, todo.id, { completed: true }), null)
    assert.equal(await repo.deleteTodo(bela.id, todo.id), false)

    const [still] = await repo.listTodos(anna.id)
    assert.equal(still.completed, false)
  })

  it('töröl, és a második törlés már false', async () => {
    const user = await repo.createUser(name('del'), 'h')
    const todo = await repo.createTodo(user.id, 'Törlendő')

    assert.equal(await repo.deleteTodo(user.id, todo.id), true)
    assert.equal(await repo.deleteTodo(user.id, todo.id), false)
    assert.deepEqual(await repo.listTodos(user.id), [])
  })

  it('a felhasználó törlésekor a todói is törlődnek (ON DELETE CASCADE)', async () => {
    const user = await repo.createUser(name('cascade'), 'h')
    await repo.createTodo(user.id, 'Velem megy')

    await pool.query('DELETE FROM users WHERE id = $1', [user.id])
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM todos WHERE user_id = $1', [user.id])
    assert.equal(rows[0].n, 0)
  })

  it('a ping működik', async () => {
    await repo.ping()
  })
})
