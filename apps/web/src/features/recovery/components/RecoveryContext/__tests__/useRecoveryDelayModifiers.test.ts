import type { MockedFunction } from 'vitest'
import { useHasFeature } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { getRecoveryDelayModifiers } from '../../../services/delay-modifier'
import { addressExBuilder, safeInfoBuilder } from '@/tests/builders/safe'
import { act, renderHook } from '@/tests/test-utils'
import { useRecoveryDelayModifiers } from '../useRecoveryDelayModifiers'

vi.mock('../../../services/delay-modifier')

const mockGetRecoveryDelayModifiers = getRecoveryDelayModifiers as MockedFunction<typeof getRecoveryDelayModifiers>

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/wallets/web3ReadOnly')
vi.mock('@/hooks/useChains')

const mockUseSafeInfo = useSafeInfo as MockedFunction<typeof useSafeInfo>
const mockUseWeb3ReadOnly = useWeb3ReadOnly as MockedFunction<typeof useWeb3ReadOnly>
const mockUseHasFeature = useHasFeature as MockedFunction<typeof useHasFeature>

describe('useRecoveryDelayModifiers', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    vi.clearAllMocks()
  })

  it('should not fetch if the current chain does not support Delay Modifiers', async () => {
    mockUseHasFeature.mockReturnValue(false)
    const provider = {}
    mockUseWeb3ReadOnly.mockReturnValue(provider as any)
    const safe = safeInfoBuilder().build()
    const safeInfo = { safe, safeAddress: safe.address.value }
    mockUseSafeInfo.mockReturnValue(safeInfo as any)

    const { result } = renderHook(() => useRecoveryDelayModifiers())

    // Give enough time for loading to occur, if it will
    await act(async () => {
      vi.advanceTimersByTime(10)
    })

    expect(result.current).toEqual([undefined, undefined, false])
    expect(mockGetRecoveryDelayModifiers).not.toHaveBeenCalledTimes(1)
  })

  it('should not fetch is there is no provider', async () => {
    mockUseHasFeature.mockReturnValue(true)
    mockUseWeb3ReadOnly.mockReturnValue(undefined)
    const safe = safeInfoBuilder().build()
    const safeInfo = { safe, safeAddress: safe.address.value }
    mockUseSafeInfo.mockReturnValue(safeInfo as any)

    const { result } = renderHook(() => useRecoveryDelayModifiers())

    // Give enough time for loading to occur, if it will
    await act(async () => {
      vi.advanceTimersByTime(10)
    })

    expect(result.current).toEqual([undefined, undefined, false])
    expect(mockGetRecoveryDelayModifiers).not.toHaveBeenCalledTimes(1)
  })

  it('should not fetch if there is no Safe modules enabled', async () => {
    mockUseHasFeature.mockReturnValue(true)
    const provider = {}
    mockUseWeb3ReadOnly.mockReturnValue(provider as any)
    const safe = safeInfoBuilder().with({ modules: [] }).build()
    const safeInfo = { safe, safeAddress: safe.address.value }
    mockUseSafeInfo.mockReturnValue(safeInfo as any)

    const { result } = renderHook(() => useRecoveryDelayModifiers())

    // Give enough time for loading to occur, if it will
    await act(async () => {
      vi.advanceTimersByTime(10)
    })

    expect(result.current).toEqual([undefined, undefined, false])
    expect(mockGetRecoveryDelayModifiers).not.toHaveBeenCalledTimes(1)
  })

  it('should not fetch if only the spending limit is enabled', async () => {
    mockUseHasFeature.mockReturnValue(true)
    const provider = {}
    mockUseWeb3ReadOnly.mockReturnValue(provider as any)
    const chainId = '5'
    const safe = safeInfoBuilder()
      .with({ chainId, modules: [{ value: '0xCFbFaC74C26F8647cBDb8c5caf80BB5b32E43134' }] })
      .build()
    const safeInfo = { safe, safeAddress: safe.address.value }
    mockUseSafeInfo.mockReturnValue(safeInfo as any)

    const { result } = renderHook(() => useRecoveryDelayModifiers())

    // Give enough time for loading to occur, if it will
    await act(async () => {
      vi.advanceTimersByTime(10)
    })

    expect(result.current).toEqual([undefined, undefined, false])
    expect(mockGetRecoveryDelayModifiers).not.toHaveBeenCalledTimes(1)
  })

  it('should otherwise fetch', async () => {
    mockUseHasFeature.mockReturnValue(true)
    const provider = {}
    mockUseWeb3ReadOnly.mockReturnValue(provider as any)
    const chainId = '5'
    const safe = safeInfoBuilder()
      .with({ chainId, modules: [addressExBuilder().build()] })
      .build()
    const safeInfo = { safe, safeAddress: safe.address.value }
    mockUseSafeInfo.mockReturnValue(safeInfo as any)

    renderHook(() => useRecoveryDelayModifiers())

    expect(mockGetRecoveryDelayModifiers).toHaveBeenCalledTimes(1)
  })
})
