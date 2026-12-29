import { renderWithUserEvent, screen } from '@/tests/test-utils'
import PartyInline from '../PartyInline'

const ADDRESS = '0x295CF4F5cA849D5AeE2bc9588759C669B4a13006'

const renderParty = (copied = false) => {
  const onCopy = jest.fn()
  const result = renderWithUserEvent(
    <PartyInline address={ADDRESS} name="Alice" avatar={<span />} tag="Proposer" copied={copied} onCopy={onCopy} />,
  )
  return { ...result, onCopy }
}

describe('PartyInline', () => {
  it('names the party with its full address', () => {
    renderParty()

    expect(screen.getByRole('group', { name: `Alice, ${ADDRESS}, Proposer` })).toBeInTheDocument()
  })

  it('copies the address from the keyboard, without opening the tooltip', async () => {
    const { user, onCopy } = renderParty()

    await user.tab()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Copy address' })).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(onCopy).toHaveBeenCalled()
  })

  it('sets up the tooltip only once focused, and keeps the focus there', async () => {
    const { user } = renderParty()
    expect(screen.queryByText(ADDRESS)).not.toBeInTheDocument()

    await user.tab()

    expect(await screen.findByText(ADDRESS)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: `Alice, ${ADDRESS}, Proposer` })).toHaveFocus()
  })

  it('says when the address is copied', () => {
    renderParty(true)

    expect(screen.getByRole('button', { name: 'Address copied' })).toBeInTheDocument()
  })
})
