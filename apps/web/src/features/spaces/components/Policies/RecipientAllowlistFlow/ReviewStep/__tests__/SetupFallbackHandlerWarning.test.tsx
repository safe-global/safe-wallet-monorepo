import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import * as useChainsModule from '@/hooks/useChains'
import SetupFallbackHandlerWarning from '../SetupFallbackHandlerWarning'

const SEPOLIA = '11155111'
const HANDLER = fakerChecksummedAddress()

describe('SetupFallbackHandlerWarning', () => {
  const chain = chainBuilder().with({ chainId: SEPOLIA }).build()

  beforeEach(() => {
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(chain)
  })

  it('links the shortened handler address to its page on the block explorer of the chain', () => {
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

    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    const link = screen.getByRole('link', { name: shortenAddress(HANDLER) })
    expect(link).toHaveAttribute('href', `https://sepolia.etherscan.io/address/${HANDLER}`)
  })

  it('offers a copy button for the full handler address', () => {
    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    expect(screen.getByTestId('copy-btn-icon')).toBeInTheDocument()
  })

  it('shows the handler without a link while the chain is not loaded', () => {
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(undefined)

    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByTestId('setup-fallback-handler-warning')).toHaveTextContent(shortenAddress(HANDLER))
  })
})
