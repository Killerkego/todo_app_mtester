import { useState, type FormEvent } from 'react'
import type { AuthMode, User } from '../types'

type Props = {
  authenticate: (mode: AuthMode, username: string, password: string) => Promise<User>
  onAuthenticated: (user: User) => void
}

export function AuthForm({ authenticate, onAuthenticated }: Props) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const isLogin = mode === 'login'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onAuthenticated(await authenticate(mode, username, password))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ismeretlen hiba.')
      setBusy(false)
    }
  }

  function switchMode() {
    setMode(isLogin ? 'register' : 'login')
    setError(null)
  }

  return (
    <section className="card auth">
      <h1>{isLogin ? 'Belépés' : 'Regisztráció'}</h1>
      <p className="muted">
        {isLogin ? 'Lépj be a feladataidhoz.' : 'Hozz létre egy fiókot, és máris vezetheted a listádat.'}
      </p>

      <form onSubmit={handleSubmit}>
        <label>
          Felhasználónév
          <input
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            minLength={3}
            maxLength={32}
          />
        </label>
        <label>
          Jelszó
          <input
            name="password"
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={isLogin ? undefined : 8}
          />
        </label>
        {!isLogin && <p className="hint">Legalább 8 karakter. A név: kisbetű, szám, pont, kötőjel, aláhúzás.</p>}

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Folyamatban…' : isLogin ? 'Belépés' : 'Fiók létrehozása'}
        </button>
      </form>

      <p className="switch">
        {isLogin ? 'Nincs még fiókod?' : 'Van már fiókod?'}{' '}
        <button type="button" className="link" onClick={switchMode}>
          {isLogin ? 'Regisztrálj' : 'Lépj be'}
        </button>
      </p>
    </section>
  )
}
