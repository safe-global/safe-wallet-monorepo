import userEvent from '@testing-library/user-event'
import { act, render, screen } from '@/tests/test-utils'
import SpaceAssetsToolbar, { type SpaceAssetsToolbarProps } from './SpaceAssetsToolbar'

const renderToolbar = (tokens?: SpaceAssetsToolbarProps['tokens']) =>
  render(
    <SpaceAssetsToolbar
      safe={{ options: [], onToggle: jest.fn() }}
      network={{ options: [], onToggle: jest.fn() }}
      chips={{ safes: [], networkNames: [] }}
      onRemove={jest.fn()}
      onClear={jest.fn()}
      tokens={tokens}
    />,
  )

describe('SpaceAssetsToolbar', () => {
  it('turns on "Show all tokens" from Manage tokens', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    const onToggleShowAll = jest.fn()
    renderToolbar({ showAll: false, onToggleShowAll, learnMoreHref: 'https://help.safe.global' })

    await user.click(screen.getByRole('button', { name: 'Manage tokens' }))
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Show all tokens' }))

    expect(onToggleShowAll).toHaveBeenCalledWith(true)
  })

  it('turns off "Show all tokens" with the keyboard', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    const onToggleShowAll = jest.fn()
    renderToolbar({ showAll: true, onToggleShowAll, learnMoreHref: 'https://help.safe.global' })

    screen.getByRole('button', { name: 'Manage tokens' }).focus()
    await user.keyboard('{ArrowDown}')
    await act(async () => {
      jest.advanceTimersByTime(100)
    })
    expect(screen.getByRole('menuitemcheckbox', { name: 'Show all tokens' })).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(onToggleShowAll).toHaveBeenCalledWith(false)
  })

  it('links to the help article about default tokens', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
    renderToolbar({ showAll: false, onToggleShowAll: jest.fn(), learnMoreHref: 'https://help.safe.global/spam' })

    await user.click(screen.getByRole('button', { name: 'Manage tokens' }))

    expect(await screen.findByRole('menuitem', { name: 'Learn more about default tokens' })).toHaveAttribute(
      'href',
      'https://help.safe.global/spam',
    )
  })

  it('has no Manage tokens without the token settings', () => {
    renderToolbar()

    expect(screen.queryByRole('button', { name: 'Manage tokens' })).not.toBeInTheDocument()
  })
})
