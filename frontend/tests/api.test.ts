import { api, ApiError } from '../src/api'

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('api', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends JSON and returns the created todo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(201, { todo: { id: 1, title: 'Tej', completed: false, createdAt: '' } }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const todo = await api.createTodo('Tej')

    expect(todo.title).toBe('Tej')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/todos',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ title: 'Tej' }) }),
    )
  })

  it('throws an ApiError with the server message and status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(401, { error: 'Hibás felhasználónév vagy jelszó.' })))

    const error = await api.login('miki', 'rossz').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect((error as ApiError).message).toBe('Hibás felhasználónév vagy jelszó.')
  })

  it('returns undefined for 204 No Content', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))

    await expect(api.deleteTodo(5)).resolves.toBeUndefined()
  })

  it('reports a network failure as status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(api.listTodos()).rejects.toMatchObject({ status: 0 })
  })
})
