import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import TokenContractAddress from '../TokenContractAddress'

describe('TokenContractAddress', () => {
  it('should name the copy button and the block explorer link by the short address of the token', () => {
    const address = fakerChecksummedAddress()
    const shortAddress = shortenAddress(address)

    render(<TokenContractAddress address={address} explorerHref={`https://explorer.example/address/${address}`} />)

    expect(screen.getByRole('button', { name: `Copy ${shortAddress}` })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `View ${shortAddress} on block explorer` })).toHaveAttribute(
      'href',
      `https://explorer.example/address/${address}`,
    )
  })

  it('should, when the chain has no block explorer link, offer only the copy button', () => {
    const address = fakerChecksummedAddress()

    render(<TokenContractAddress address={address} />)

    expect(screen.getByRole('button', { name: `Copy ${shortenAddress(address)}` })).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
