import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthForm } from '../../src/components/AuthForm'

const user = { id: 1, username: 'miki' }

describe('AuthForm', () => {
  it('logs in with the typed credentials', async () => {
    const authenticate = vi.fn().mockResolvedValue(user)
    const onAuthenticated = vi.fn()
    render(<AuthForm authenticate={authenticate} onAuthenticated={onAuthenticated} />)
    const u = userEvent.setup()

    await u.type(screen.getByLabelText('Felhasználónév'), 'miki')
    await u.type(screen.getByLabelText('Jelszó'), 'jelszo123')
    await u.click(screen.getByRole('button', { name: 'Belépés' }))

    expect(authenticate).toHaveBeenCalledWith('login', 'miki', 'jelszo123')
    expect(onAuthenticated).toHaveBeenCalledWith(user)
  })

  it('switches to registration mode', async () => {
    const authenticate = vi.fn().mockResolvedValue(user)
    render(<AuthForm authenticate={authenticate} onAuthenticated={vi.fn()} />)
    const u = userEvent.setup()

    await u.click(screen.getByRole('button', { name: 'Regisztrálj' }))
    expect(screen.getByRole('heading', { name: 'Regisztráció' })).toBeInTheDocument()

    await u.type(screen.getByLabelText('Felhasználónév'), 'anna')
    await u.type(screen.getByLabelText('Jelszó'), 'jelszo123')
    await u.click(screen.getByRole('button', { name: 'Fiók létrehozása' }))

    expect(authenticate).toHaveBeenCalledWith('register', 'anna', 'jelszo123')
  })

  it('shows the error message when authentication fails', async () => {
    const authenticate = vi.fn().mockRejectedValue(new Error('Hibás felhasználónév vagy jelszó.'))
    const onAuthenticated = vi.fn()
    render(<AuthForm authenticate={authenticate} onAuthenticated={onAuthenticated} />)
    const u = userEvent.setup()

    await u.type(screen.getByLabelText('Felhasználónév'), 'miki')
    await u.type(screen.getByLabelText('Jelszó'), 'rossz-jelszo')
    await u.click(screen.getByRole('button', { name: 'Belépés' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Hibás felhasználónév vagy jelszó.')
    expect(onAuthenticated).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Belépés' })).toBeEnabled()
  })
})
