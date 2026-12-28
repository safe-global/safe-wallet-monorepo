import { faker } from '@faker-js/faker'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import {
  SETUP_FALLBACK_HANDLER_LEAD,
  SETUP_FALLBACK_HANDLER_TAIL,
  SETUP_FALLBACK_HANDLER_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { render, screen } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { getBlockExplorerLink } from '@/utils/chains'
import * as useChainsModule from '@/hooks/useChains'
import SetupFallbackHandlerWarning from '../SetupFallbackHandlerWarning'

const SEPOLIA = '11155111'
const HANDLER = checksumAddress(faker.finance.ethereumAddress())

describe('SetupFallbackHandlerWarning', () => {
  const chain = chainBuilder().with({ chainId: SEPOLIA }).build()

  beforeEach(() => {
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(chain)
  })

  it('shows the title and the setup-and-removal copy', () => {
    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    const warning = screen.getByTestId('setup-fallback-handler-warning')
    expect(warning).toHaveTextContent(SETUP_FALLBACK_HANDLER_TITLE)
    expect(warning).toHaveTextContent(SETUP_FALLBACK_HANDLER_LEAD)
    expect(warning).toHaveTextContent(SETUP_FALLBACK_HANDLER_TAIL)
  })

  it('shows the handler as a shortened address linked to the block explorer', () => {
    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    const link = screen.getByRole('link')
    expect(link).toHaveTextContent(shortenAddress(HANDLER))
    expect(link).toHaveAttribute('href', getBlockExplorerLink(chain, HANDLER)?.href)
  })

  it('offers a copy button for the full handler address', () => {
    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    expect(screen.getByTestId('copy-btn-icon')).toBeInTheDocument()
  })

  it('shows the handler without a link when the chain has no block explorer', () => {
    jest.spyOn(useChainsModule, 'useChain').mockReturnValue(undefined)
    render(<SetupFallbackHandlerWarning chainId={SEPOLIA} fallbackHandler={HANDLER} />)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByTestId('setup-fallback-handler-warning')).toHaveTextContent(shortenAddress(HANDLER))
  })
})
