import { render, screen, within } from '@/tests/test-utils'
import TokenRecipientsIsland, { IslandRecipient } from './TokenRecipientsIsland'

const ICON = <span data-testid="token-icon" />

describe('TokenRecipientsIsland', () => {
  it('should show the token above its recipients, each with its badge', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" badge={<span>Added</span>}>
        <IslandRecipient>Alice</IslandRecipient>
        <IslandRecipient badge={<span>Removed</span>}>Bob</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    const header = screen.getByTestId('allowlist-token')
    const [alice, bob] = screen.getAllByTestId('allowlist-recipient')
    expect(header).toHaveTextContent('USDCAdded')
    expect(header.compareDocumentPosition(alice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(bob).getByText('Removed')).toBeInTheDocument()
  })

  it('should, when given the address of the token, show it short beside the symbol', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" address="0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238">
        <IslandRecipient>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByTestId('allowlist-token')).toHaveTextContent('USDC0x1c7D...7238')
  })

  it('should, when given the rendered address of the token, show it under the symbol instead of the short one', () => {
    const address = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" address={address} addressValue={<span>{address}</span>}>
        <IslandRecipient>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByTestId('allowlist-token')).toHaveTextContent(new RegExp(`^USDC${address}$`))
    expect(screen.getByTestId('allowlist-token-address')).toHaveTextContent(address)
  })

  it('should, when given the short address of the token with its actions, show it under the symbol', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" shortAddressValue={<span>0x1c7D...7238</span>} badge="Removed">
        <IslandRecipient>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByTestId('allowlist-token')).toHaveTextContent(/^USDC0x1c7D...7238Removed$/)
    expect(screen.queryByTestId('allowlist-token-address')).not.toBeInTheDocument()
  })

  it('should, when the token is removed, strike through its short address too', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" shortAddressValue={<span>0x1c7D...7238</span>} isRemoved>
        <IslandRecipient isRemoved>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByTestId('allowlist-token-short-address')).toHaveClass('line-through')
  })

  it('should, when the token is removed, strike through its symbol and dim its icon', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" isRemoved>
        <IslandRecipient isRemoved>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByTestId('allowlist-token-symbol')).toHaveClass('line-through')
    expect(screen.getByTestId('token-icon').parentElement).toHaveClass('opacity-50')
    expect(screen.getByText('Alice')).toHaveClass('line-through')
  })

  it('should, when titled, set the token apart with a bolder symbol and a divider above the labelled recipients', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" isTitled recipientsLabel="Allowed recipients (1)">
        <IslandRecipient>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    const divider = screen.getByRole('separator')
    const label = screen.getByText('Allowed recipients (1)')
    expect(screen.getByTestId('allowlist-token-symbol')).toHaveClass('font-semibold')
    expect(
      screen.getByTestId('allowlist-token').compareDocumentPosition(divider) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(divider.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      label.compareDocumentPosition(screen.getByTestId('allowlist-recipient')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('should, when titled without a label, show the divider alone', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC" isTitled isRemoved>
        <IslandRecipient isRemoved>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByRole('separator')).toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-recipients-label')).not.toBeInTheDocument()
  })

  it('should, when not titled, show no divider and keep the lighter symbol', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC">
        <IslandRecipient>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.queryByRole('separator')).not.toBeInTheDocument()
    expect(screen.getByTestId('allowlist-token-symbol')).toHaveClass('font-medium')
  })

  it('should, when nothing is removed, strike through nothing', () => {
    render(
      <TokenRecipientsIsland icon={ICON} symbol="USDC">
        <IslandRecipient>Alice</IslandRecipient>
      </TokenRecipientsIsland>,
    )

    expect(screen.getByTestId('allowlist-token-symbol')).not.toHaveClass('line-through')
    expect(screen.getByText('Alice')).not.toHaveClass('line-through')
  })
})
