import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

export const COOKIE_NAME = 'token'
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60
const BCRYPT_ROUNDS = 12

// Előre kiszámolt hash ismeretlen felhasználóhoz: így a válaszidőből nem derül ki, létezik-e a fiók.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS)

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH)
}

export function signToken(user, secret) {
  return jwt.sign({ sub: String(user.id), username: user.username }, secret, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL_SECONDS,
  })
}

export function verifyToken(token, secret) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    const id = Number(payload.sub)
    if (!Number.isInteger(id)) return null
    return { id, username: payload.username }
  } catch {
    return null
  }
}

export function cookieOptions(secure) {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS * 1000,
  }
}

export function requireAuth(secret) {
  return (req, res, next) => {
    const user = verifyToken(req.cookies?.[COOKIE_NAME], secret)
    if (!user) return res.status(401).json({ error: 'Bejelentkezés szükséges.' })
    req.user = user
    next()
  }
}
