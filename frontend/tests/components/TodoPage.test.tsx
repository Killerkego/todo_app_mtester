import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api, ApiError } from '../../src/api'
import { TodoPage } from '../../src/components/TodoPage'
import type { Todo } from '../../src/types'

// Az API hívásokat kicseréljük; az ApiError osztály a valódi marad,
// így a komponens `instanceof ApiError` vizsgálata ugyanúgy működik.
vi.mock('../../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/api')>()
  return {
    ...actual,
    api: {
      listTodos: vi.fn(),
      createTodo: vi.fn(),
      updateTodo: vi.fn(),
      deleteTodo: vi.fn(),
    },
  }
})

const todo = (id: number, title: string, completed = false): Todo => ({
  id,
  title,
  completed,
  createdAt: '2026-12-02T10:00:00.000Z',
})

function renderPage() {
  const onSessionExpired = vi.fn()
  render(<TodoPage user={{ id: 1, username: 'miki' }} onLogout={vi.fn()} onSessionExpired={onSessionExpired} />)
  return { onSessionExpired, user: userEvent.setup() }
}

describe('TodoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('loads and shows the todos with the remaining count', async () => {
    vi.mocked(api.listTodos).mockResolvedValue([todo(2, 'Kenyér'), todo(1, 'Tej', true)])
    renderPage()

    expect(await screen.findByText('Kenyér')).toBeInTheDocument()
    expect(screen.getByText('Tej')).toBeInTheDocument()
    expect(screen.getByText('1 hátralévő feladat')).toBeInTheDocument()
  })

  it('adds a new todo to the top of the list and clears the input', async () => {
    vi.mocked(api.listTodos).mockResolvedValue([todo(1, 'Régi')])
    vi.mocked(api.createTodo).mockResolvedValue(todo(2, 'Új feladat szövege'))
    const { user } = renderPage()
    await screen.findByText('Régi')

    const input = screen.getByLabelText('Új feladat')
    await user.type(input, '  Új feladat szövege  ')
    await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

    expect(api.createTodo).toHaveBeenCalledWith('Új feladat szövege')
    await waitFor(() => expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Új feladat szövege'))
    expect(input).toHaveValue('')
  })

  it('rolls the checkbox back and shows the error when saving fails', async () => {
    vi.mocked(api.listTodos).mockResolvedValue([todo(1, 'Tej')])
    vi.mocked(api.updateTodo).mockRejectedValue(new ApiError(500, 'Szerverhiba.'))
    const { user } = renderPage()
    const checkbox = await screen.findByRole('checkbox', { name: 'Tej kész' })

    await user.click(checkbox)

    expect(api.updateTodo).toHaveBeenCalledWith(1, { completed: true })
    expect(await screen.findByRole('alert')).toHaveTextContent('Szerverhiba.')
    expect(checkbox).not.toBeChecked()
  })

  it('puts a todo back when deleting it fails', async () => {
    vi.mocked(api.listTodos).mockResolvedValue([todo(1, 'Tej')])
    vi.mocked(api.deleteTodo).mockRejectedValue(new ApiError(0, 'A szerver nem érhető el.'))
    const { user } = renderPage()
    await screen.findByText('Tej')

    await user.click(screen.getByRole('button', { name: 'Tej törlése' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A szerver nem érhető el.')
    expect(screen.getByText('Tej')).toBeInTheDocument()
  })

  it('reports an expired session instead of showing an error (401)', async () => {
    vi.mocked(api.listTodos).mockRejectedValue(new ApiError(401, 'Bejelentkezés szükséges.'))
    const { onSessionExpired } = renderPage()

    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
