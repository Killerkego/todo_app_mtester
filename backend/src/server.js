import pg from 'pg'
import { createApp } from './app.js'
import { createPgRepo, migrate } from './repo/pgRepo.js'

// Kapcsolat: DATABASE_URL, vagy a szabványos PGHOST / PGUSER / PGPASSWORD / PGDATABASE változók.
const port = Number(process.env.PORT ?? 3000)
const jwtSecret = process.env.JWT_SECRET
const cookieSecure = process.env.COOKIE_SECURE === 'true'
// Belépés/regisztráció kérések száma IP-nként 15 percenként (E2E tesztekhez megemelhető).
const authRateLimitMax = Number(process.env.AUTH_RATE_LIMIT_MAX ?? 20)

if (!jwtSecret || jwtSecret.length < 32) {
  console.error('JWT_SECRET hiányzik vagy rövidebb 32 karakternél.')
  process.exit(1)
}

const pool = new pg.Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {})

async function waitForDatabase(attempts = 30) {
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query('SELECT 1')
      return
    } catch (err) {
      if (i === attempts) throw err
      console.log(`Adatbázisra várás (${i}/${attempts}): ${err.message}`)
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
}

await waitForDatabase()
await migrate(pool)

const app = createApp({
  repo: createPgRepo(pool),
  jwtSecret,
  cookieSecure,
  authRateLimit: { windowMs: 15 * 60_000, max: authRateLimitMax },
})
const server = app.listen(port, () => console.log(`Backend fut: http://0.0.0.0:${port}`))

const shutdown = () => {
  server.close(() => pool.end().finally(() => process.exit(0)))
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
