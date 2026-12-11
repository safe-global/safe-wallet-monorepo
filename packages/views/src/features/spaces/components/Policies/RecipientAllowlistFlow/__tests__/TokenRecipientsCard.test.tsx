import { renderWithUserEvent, screen } from '@/tests/test-utils'
import TokenRecipientsCard from '../TokenRecipientsCard'

const TOKEN = <span data-testid="token-field" />
const RECIPIENTS = <span data-testid="recipients-field" />

describe('TokenRecipientsCard', () => {
  it('should, when rendered, show the token field above the recipients field', () => {
    renderWithUserEvent(<TokenRecipientsCard token={TOKEN} recipients={RECIPIENTS} />)

    const token = screen.getByTestId('token-field')
    const recipients = screen.getByTestId('recipients-field')
    expect(token.compareDocumentPosition(recipients) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Only transfers of this token to these recipients will be allowed.')).toBeInTheDocument()
  })

  it('should, when it cannot be removed, show no remove button', () => {
    renderWithUserEvent(<TokenRecipientsCard token={TOKEN} recipients={RECIPIENTS} />)

    expect(screen.queryByRole('button', { name: 'Remove token' })).not.toBeInTheDocument()
  })

  it('should, when the remove button is clicked, remove the card', async () => {
    const onRemove = jest.fn()
    const { user } = renderWithUserEvent(
      <TokenRecipientsCard token={TOKEN} recipients={RECIPIENTS} onRemove={onRemove} />,
    )

    await user.click(screen.getByRole('button', { name: 'Remove token' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
  })
})
