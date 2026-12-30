import { render, screen, fireEvent, mockClipboard } from '@/tests/test-utils'
import SafeCardReadOnly from '../SafeCardReadOnly'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { chainBuilder } from '@/tests/builders/chains'
import type { RootState } from '@/store'
import * as gatewayApi from '@/store/api/gateway'
import * as gatewaySlices from '@/store/api/gateway'

class MockIntersectionObserver {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
  takeRecords = vi.fn(() => [])
  root = null
  rootMargin = ''
  thresholds = []
}

Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
})

const mockChains = [chainBuilder().with({ chainId: '1', shortName: 'eth', chainName: 'Ethereum' }).build()]

vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: mockChains }),
  useChain: (chainId: string) => mockChains.find((chain) => chain.chainId === chainId),
  useHasFeature: () => false,
}))

vi.mock('@/hooks/useSafeAddress', () => ({
  default: vi.fn(() => '0x0000000000000000000000000000000000000000'),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: vi.fn(() => null),
}))

vi.mock('@/hooks/useIsSpaceRoute', () => ({
  useIsSpaceRoute: vi.fn(() => true),
}))

vi.mock('../SpaceSafeContextMenu', () => ({
  default: () => null,
}))
vi.mock('../../hooks/useGetSpaceAddressBook', async () => ({
  ...(await vi.importActual('../../hooks/useGetSpaceAddressBook')),
  default: () => [],
}))
vi.mock('../../hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => undefined,
}))

describe('SafeCardReadOnly', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(gatewayApi, 'useGetSafeOverviewQuery').mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never)
    vi.spyOn(gatewaySlices, 'useGetSafeOverviewQuery').mockReturnValue({ data: undefined } as never)
  })

  it('does not render the chip for a deployed safe', () => {
    const safe = safeItemBuilder().with({ chainId: '1', address: '0xDEADBEEF' }).build()

    render(<SafeCardReadOnly safe={safe} />)

    expect(screen.queryByTestId('pending-activation-chip')).toBeNull()
  })

  it('renders a copy-address button and copies the address', () => {
    const writeText = mockClipboard()
    const safe = safeItemBuilder().with({ chainId: '1', address: '0xDEADBEEF' }).build()

    render(<SafeCardReadOnly safe={safe} />)

    const copyButton = screen.getByRole('button', { name: 'Copy address' })
    expect(copyButton).toBeInTheDocument()

    fireEvent.click(copyButton)
    expect(writeText).toHaveBeenCalledWith(safe.address)
  })

  it('renders the Not activated chip for an undeployed safe', () => {
    const safe = safeItemBuilder().with({ chainId: '1', address: '0xDEADBEEF' }).build()

    render(<SafeCardReadOnly safe={safe} />, {
      initialReduxState: {
        undeployedSafes: {
          '1': {
            '0xDEADBEEF': {
              status: { status: 'AWAITING_EXECUTION' },
              props: { safeAccountConfig: { owners: ['0x111'], threshold: 1 } },
            },
          },
        },
      } as unknown as Partial<RootState>,
    })

    expect(screen.getByTestId('pending-activation-chip')).toBeInTheDocument()
  })

  it('renders the Not activated chip in place of the balance for an undeployed safe', () => {
    const safe = safeItemBuilder().with({ chainId: '1', address: '0xDEADBEEF' }).build()

    render(<SafeCardReadOnly safe={safe} />, {
      initialReduxState: {
        undeployedSafes: {
          '1': {
            '0xDEADBEEF': {
              status: { status: 'AWAITING_EXECUTION' },
              props: { safeAccountConfig: { owners: ['0x111'], threshold: 1 } },
            },
          },
        },
      } as unknown as Partial<RootState>,
    })

    const chip = screen.getByTestId('pending-activation-chip')

    const balanceColumn = screen.getByTestId('balance-column')
    expect(balanceColumn.contains(chip)).toBe(true)
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument()
  })
})
