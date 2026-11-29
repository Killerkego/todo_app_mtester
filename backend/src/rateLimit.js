// Egyszerű, memóriában tartott korlátozó a belépési és regisztrációs kérésekre (IP-nként).
// Egy backend példányhoz elég; több példány esetén közös tár (pl. Redis) kellene.
export function rateLimit({ windowMs, max, now = Date.now }) {
  const hits = new Map()

  return (req, res, next) => {
    const time = now()
    const key = req.ip ?? 'unknown'
    const entry = hits.get(key)

    if (!entry || entry.resetAt <= time) {
      hits.set(key, { count: 1, resetAt: time + windowMs })
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt <= time) hits.delete(k)
      }
      return next()
    }

    entry.count += 1
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - time) / 1000)))
      return res.status(429).json({ error: 'Túl sok próbálkozás. Próbáld újra később.' })
    }
    next()
  }
}
