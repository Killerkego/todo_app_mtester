// Bemeneti adatok ellenőrzése. Minden függvény { value } vagy { error } objektumot ad vissza.

const USERNAME_PATTERN = /^[a-z0-9_.-]{3,32}$/
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72 // a bcrypt csak az első 72 bájtot használja
export const TITLE_MAX = 200

export function validateCredentials(body) {
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!USERNAME_PATTERN.test(username)) {
    return {
      error: 'A felhasználónév 3–32 karakter lehet: kisbetű, szám, pont, kötőjel vagy aláhúzás.',
    }
  }
  if (password.length < PASSWORD_MIN || Buffer.byteLength(password) > PASSWORD_MAX) {
    return { error: `A jelszó legalább ${PASSWORD_MIN} és legfeljebb ${PASSWORD_MAX} karakter legyen.` }
  }
  return { value: { username, password } }
}

export function validateTitle(raw) {
  const title = typeof raw === 'string' ? raw.trim() : ''
  if (title.length === 0) return { error: 'A feladat szövege nem lehet üres.' }
  if (title.length > TITLE_MAX) return { error: `A feladat legfeljebb ${TITLE_MAX} karakter lehet.` }
  return { value: title }
}

export function validateTodoPatch(body) {
  const patch = {}
  if (body?.title !== undefined) {
    const result = validateTitle(body.title)
    if (result.error) return result
    patch.title = result.value
  }
  if (body?.completed !== undefined) {
    if (typeof body.completed !== 'boolean') return { error: 'A completed mező csak true vagy false lehet.' }
    patch.completed = body.completed
  }
  if (Object.keys(patch).length === 0) return { error: 'Nincs módosítandó mező.' }
  return { value: patch }
}

export function parseId(raw) {
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null
}
