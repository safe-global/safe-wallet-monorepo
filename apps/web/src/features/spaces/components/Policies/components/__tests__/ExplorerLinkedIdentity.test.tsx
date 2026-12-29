import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import * as useChainsModule from '@/hooks/useChains'
import ExplorerLinkedIdentity from '../ExplorerLinkedIdentity'

const SEPOLIA = '11155111'
const ADDRESS = fakerChecksummedAddress()

describe('ExplorerLinkedIdentity', () => {
  const chain = chainBuilder().with({ chainId: SEPOLIA }).build()

  beforeEach(() => {
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(chain)
  })

  it('links the shortened address to its page on the block explorer of the chain', () => {
    const sepolia = chainBuilder()
      .with({
        chainId: SEPOLIA,
        blockExplorerUriTemplate: {
          address: 'https://sepolia.etherscan.io/address/{{address}}',
          txHash: 'https://sepolia.etherscan.io/tx/{{txHash}}',
          api: 'https://api-sepolia.etherscan.io/api',
        },
      })
      .build()
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(sepolia)

    render(<ExplorerLinkedIdentity chainId={SEPOLIA} address={ADDRESS} />)

    const link = screen.getByRole('link', { name: shortenAddress(ADDRESS) })
    expect(link).toHaveAttribute('href', `https://sepolia.etherscan.io/address/${ADDRESS}`)
  })

  it('offers a copy button for the full address', () => {
    render(<ExplorerLinkedIdentity chainId={SEPOLIA} address={ADDRESS} />)

    expect(screen.getByTestId('copy-btn-icon')).toBeInTheDocument()
  })

  it('shows the address without a link while the chain is not loaded', () => {
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(undefined)

    render(<ExplorerLinkedIdentity chainId={SEPOLIA} address={ADDRESS} />)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(shortenAddress(ADDRESS))).toBeInTheDocument()
  })
})
