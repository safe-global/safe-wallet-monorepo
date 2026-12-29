import { act, renderWithUserEvent, screen } from '@/tests/test-utils'
import LazyTooltip from '../LazyTooltip'

const renderTooltip = () =>
  renderWithUserEvent(
    <LazyTooltip render={<span tabIndex={0} role="group" aria-label="Alice" />} content="Full address">
      Alice
    </LazyTooltip>,
  )

describe('LazyTooltip', () => {
  it('sets up on the first hover without opening, and leaves nothing open after a fast pass', async () => {
    const { user } = renderTooltip()

    await user.hover(screen.getByRole('group', { name: 'Alice' }))
    await user.unhover(screen.getByRole('group', { name: 'Alice' }))
    await act(() => jest.advanceTimersByTimeAsync(1000))

    expect(screen.queryByText('Full address')).not.toBeInTheDocument()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('opens on the next hover and closes when the pointer leaves', async () => {
    const { user } = renderTooltip()
    await user.hover(screen.getByRole('group', { name: 'Alice' }))
    await user.unhover(screen.getByRole('group', { name: 'Alice' }))

    await user.hover(screen.getByRole('group', { name: 'Alice' }))
    expect(await screen.findByText('Full address')).toBeInTheDocument()

    await user.unhover(screen.getByRole('group', { name: 'Alice' }))
    await act(() => jest.advanceTimersByTimeAsync(1000))
    expect(screen.queryByText('Full address')).not.toBeInTheDocument()
  })

  it('opens on focus and keeps the focus on the trigger', async () => {
    const { user } = renderTooltip()

    await user.tab()

    expect(await screen.findByText('Full address')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Alice' })).toHaveFocus()
  })
})
