import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TodoItem } from '../../src/components/TodoItem'
import type { Todo } from '../../src/types'

const todo: Todo = { id: 7, title: 'Tej', completed: false, createdAt: '2026-11-29T10:00:00.000Z' }

function setup(overrides: Partial<Todo> = {}) {
  const handlers = { onToggle: vi.fn(), onDelete: vi.fn(), onRename: vi.fn() }
  const item = { ...todo, ...overrides }
  render(
    <ul>
      <TodoItem todo={item} {...handlers} />
    </ul>,
  )
  return { ...handlers, item, user: userEvent.setup() }
}

describe('TodoItem', () => {
  it('renders the title and the completed state', () => {
    setup({ completed: true })

    expect(screen.getByText('Tej')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Tej kész' })).toBeChecked()
    expect(screen.getByRole('listitem')).toHaveClass('done')
  })

  it('calls onToggle when the checkbox is clicked', async () => {
    const { onToggle, item, user } = setup()

    await user.click(screen.getByRole('checkbox'))

    expect(onToggle).toHaveBeenCalledWith(item)
  })

  it('calls onDelete when the delete button is clicked', async () => {
    const { onDelete, item, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Tej törlése' }))

    expect(onDelete).toHaveBeenCalledWith(item)
  })

  it('renames with Enter and trims the new title', async () => {
    const { onRename, item, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Tej szerkesztése' }))
    const input = screen.getByRole('textbox', { name: 'Feladat szerkesztése' })
    await user.clear(input)
    await user.type(input, '  Zabtej  {Enter}')

    expect(onRename).toHaveBeenCalledWith(item, 'Zabtej')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('cancels editing with Escape', async () => {
    const { onRename, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Tej szerkesztése' }))
    await user.type(screen.getByRole('textbox'), 'xyz{Escape}')

    expect(onRename).not.toHaveBeenCalled()
    expect(screen.getByText('Tej')).toBeInTheDocument()
  })
})
