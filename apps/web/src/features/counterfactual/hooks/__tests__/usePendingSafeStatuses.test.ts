import type * as SafeCreationEventsModule from '../../public/services/safeCreationEvents'
import type { Mock } from 'vitest'
import { renderHook, waitFor } from '@/tests/test-utils'
import usePendingSafeStatus from '../usePendingSafeStatuses'
import {
  SafeCreationEvent,
  safeCreationDispatch,
  safeCreationSubscribe,
} from '../../public/services/safeCreationEvents'
import { pollSafeInfo } from '@/components/new-safe/create/logic'
import { defaultSafeInfo } from '@safe-global/store/slices/SafeInfo/utils'
import { PayMethod } from '@safe-global/utils/features/counterfactual/types'

vi.mock('../../public/services/safeCreationEvents', async () => {
  const actual = await vi.importActual<typeof SafeCreationEventsModule>('../../public/services/safeCreationEvents')
  return {
    ...actual,
    safeCreationSubscribe: vi.fn(),
    safeCreationDispatch: vi.fn(),
  }
})

vi.mock('@/components/new-safe/create/logic', () => ({
  pollSafeInfo: vi.fn(),
}))

vi.mock('@/hooks/useChainId', () => ({
  default: vi.fn(),
}))

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(),
}))

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(),
}))

vi.mock('@/hooks/wallets/web3ReadOnly', () => ({
  useWeb3ReadOnly: vi.fn(),
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))
vi.mock('@/services/analytics/events/createLoadSafe', async () => ({
  ...(await vi.importActual('@/services/analytics/events/createLoadSafe')),
  CREATE_SAFE_EVENTS: {},
}))
vi.mock('@/services/analytics/mixpanel-events', async () => ({
  ...(await vi.importActual('@/services/analytics/mixpanel-events')),
  MixpanelEventParams: {},
}))

vi.mock('@/utils/wallets', () => ({
  isSmartContract: vi.fn(),
}))

const mockUseChainId = (await import('@/hooks/useChainId')).default as Mock
const mockUseCurrentChain = (await import('@/hooks/useChains')).useCurrentChain as Mock
const mockUseSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
const mockUseWeb3ReadOnly = (await import('@/hooks/wallets/web3ReadOnly')).useWeb3ReadOnly as Mock
const mockIsSmartContract = (await import('@/utils/wallets')).isSmartContract as Mock

describe('usePendingSafeStatuses', () => {
  const chainId = '1'
  const safeAddress = '0x1111111111111111111111111111111111111111'

  const setupMocks = () => {
    mockUseChainId.mockReturnValue(chainId)
    mockUseCurrentChain.mockReturnValue({ chainId, chainName: 'Ethereum' })
    mockUseSafeInfo.mockReturnValue({
      safe: { ...defaultSafeInfo, chainId, address: { value: safeAddress } },
      safeAddress,
      safeLoaded: true,
      safeLoading: false,
    })
    mockUseWeb3ReadOnly.mockReturnValue({
      getBlockNumber: vi.fn().mockResolvedValue(123),
      getNetwork: vi.fn().mockResolvedValue({ chainId: BigInt(chainId) }),
    })
    mockIsSmartContract.mockResolvedValue(false)
  }

  beforeEach(() => {
    vi.resetAllMocks()
    ;(pollSafeInfo as Mock).mockResolvedValue(undefined)
  })

  it('polls CGW and dispatches INDEXED on SUCCESS', async () => {
    setupMocks()

    const subscriptions: Record<string, (detail: unknown) => void> = {}
    ;(safeCreationSubscribe as Mock).mockImplementation((event, callback) => {
      subscriptions[event] = callback
      return vi.fn()
    })

    renderHook(() => usePendingSafeStatus(), { initialReduxState: { undeployedSafes: {} } })

    subscriptions[SafeCreationEvent.SUCCESS]?.({
      groupKey: 'group',
      safeAddress,
      chainId,
      type: PayMethod.PayLater,
    })

    await waitFor(() => {
      expect(pollSafeInfo).toHaveBeenCalledWith(chainId, safeAddress)
      expect(safeCreationDispatch).toHaveBeenCalledWith(SafeCreationEvent.INDEXED, {
        groupKey: 'group',
        safeAddress,
        chainId,
      })
    })
  })
})
