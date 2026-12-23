import { faker } from '@faker-js/faker'
import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { mockCurrentChain } from '@/tests/mocks/hooks'
import useOnboard from '@/hooks/wallets/useOnboard'
import useIsWrongChain from '@/hooks/useIsWrongChain'
import { switchWalletChain } from '@/services/tx/tx-sender/sdk'
import ChainSwitcher from '.'

jest.mock('@/hooks/useChains', () => ({ __esModule: true, useCurrentChain: jest.fn() }))
jest.mock('@/hooks/wallets/useOnboard')
jest.mock('@/hooks/useIsWrongChain')
jest.mock('@/services/tx/tx-sender/sdk')

const onboard = {} as NonNullable<ReturnType<typeof useOnboard>>

describe('ChainSwitcher', () => {
  let chain: ReturnType<typeof mockCurrentChain>

  beforeEach(() => {
    jest.clearAllMocks()
    chain = mockCurrentChain({ chainId: faker.string.numeric(3) })
    jest.mocked(useOnboard).mockReturnValue(onboard)
  })

  it('renders nothing when the wallet is on the right chain', () => {
    jest.mocked(useIsWrongChain).mockReturnValue(false)

    render(<ChainSwitcher />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it.each([true, false])('switches the wallet to the current chain when clicked, primaryCta=%s', async (primaryCta) => {
    jest.mocked(useIsWrongChain).mockReturnValue(true)
    render(<ChainSwitcher primaryCta={primaryCta} />)

    fireEvent.click(screen.getByRole('button'))

    await waitFor(() => expect(switchWalletChain).toHaveBeenCalledWith(onboard, chain.chainId))
  })
})
