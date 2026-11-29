import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { AuthForm } from './components/AuthForm'
import { TodoPage } from './components/TodoPage'
import type { AuthMode, User } from './types'

type Session = { status: 'loading' } | { status: 'anonymous' } | { status: 'authenticated'; user: User }

const authenticate = (mode: AuthMode, username: string, password: string) =>
  mode === 'login' ? api.login(username, password) : api.register(username, password)

function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' })

  useEffect(() => {
    api
      .me()
      .then((user) => setSession({ status: 'authenticated', user }))
      .catch(() => setSession({ status: 'anonymous' }))
  }, [])

  const handleSessionExpired = useCallback(() => setSession({ status: 'anonymous' }), [])

  async function handleLogout() {
    await api.logout().catch(() => {})
    setSession({ status: 'anonymous' })
  }

  return (
    <main className="shell">
      <p className="brand">mtester.dev</p>
      {session.status === 'loading' && <p className="muted center">Betöltés…</p>}
      {session.status === 'anonymous' && (
        <AuthForm authenticate={authenticate} onAuthenticated={(user) => setSession({ status: 'authenticated', user })} />
      )}
      {session.status === 'authenticated' && (
        <TodoPage
          key={session.user.id}
          user={session.user}
          onLogout={handleLogout}
          onSessionExpired={handleSessionExpired}
        />
      )}
    </main>
  )
}

export default App
