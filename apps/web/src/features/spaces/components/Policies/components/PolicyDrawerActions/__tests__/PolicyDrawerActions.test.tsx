import { render, renderWithUserEvent, screen } from '@/tests/test-utils'
import PolicyDrawerActions from '../PolicyDrawerActions'

describe('PolicyDrawerActions', () => {
  it('labels the action from its prop', () => {
    render(<PolicyDrawerActions actionLabel="Review transaction" onClick={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeInTheDocument()
  })

  it('calls back when the action is clicked', async () => {
    const onClick = jest.fn()
    const { user } = renderWithUserEvent(<PolicyDrawerActions actionLabel="Submit delegation" onClick={onClick} />)

    await user.click(screen.getByRole('button', { name: 'Submit delegation' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('renders the action as a link when given an href', () => {
    render(<PolicyDrawerActions actionLabel="Review transaction" href="/transactions/tx?id=0x9f3c" />)

    expect(screen.getByRole('link', { name: 'Review transaction' })).toHaveAttribute(
      'href',
      '/transactions/tx?id=0x9f3c',
    )
  })

  it('should, when given a note, show it under the button', () => {
    render(<PolicyDrawerActions actionLabel="Review transaction" disabled note="Checking the Safe's queue…" />)

    const note = screen.getByRole('status')
    expect(note).toHaveTextContent("Checking the Safe's queue…")
    expect(
      screen.getByRole('button', { name: 'Review transaction' }).compareDocumentPosition(note) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('shows no hint unless one is given', () => {
    render(<PolicyDrawerActions actionLabel="Submit delegation" onClick={jest.fn()} />)

    expect(screen.queryByText(/wallet/i)).not.toBeInTheDocument()
  })

  it('renders a disabled action that has no handler to call', () => {
    render(<PolicyDrawerActions actionLabel="Edit" disabled hint="Editing a spending limit is coming soon." />)

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.getByText('Editing a spending limit is coming soon.')).toBeInTheDocument()
  })

  it('explains a disabled action and does not fire it', async () => {
    const onClick = jest.fn()
    const { user } = renderWithUserEvent(
      <PolicyDrawerActions
        actionLabel="Remove proposer"
        onClick={onClick}
        disabled
        hint="Only signers of this Treasury can delete or edit this Proposer role."
      />,
    )

    expect(screen.getByText('Only signers of this Treasury can delete or edit this Proposer role.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove proposer' }))

    expect(onClick).not.toHaveBeenCalled()
  })
})
