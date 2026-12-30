import type { Mock } from 'vitest'
import { renderHook, waitFor } from '@/tests/test-utils'
import { useBytecodeComparison, _resetBytecodeComparisonCache } from '../useBytecodeComparison'
import { ImplementationVersionState } from '@safe-global/store/gateway/types'

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/wallets/web3ReadOnly', async () => ({
  ...(await vi.importActual('@/hooks/wallets/web3ReadOnly')),
  useWeb3ReadOnly: vi.fn(),
}))
vi.mock('@/hooks/useChains', () => ({ useCurrentChain: vi.fn(() => undefined) }))

const mockUseSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
const mockUseWeb3ReadOnly = (await import('@/hooks/wallets/web3ReadOnly')).useWeb3ReadOnly as Mock

const IMPLEMENTATION = '0x0000000000000000000000000000000000000abc'

const unknownSafe = {
  implementationVersionState: ImplementationVersionState.UNKNOWN,
  version: '1.3.0',
  chainId: '1',
  implementation: { value: IMPLEMENTATION },
  address: { value: '0x0000000000000000000000000000000000000001' },
}

describe('useBytecodeComparison caching', () => {
  let getCode: Mock

  beforeEach(() => {
    vi.clearAllMocks()
    _resetBytecodeComparisonCache()
    getCode = vi.fn().mockResolvedValue('0x1234')
    mockUseSafeInfo.mockReturnValue({ safe: unknownSafe })
    mockUseWeb3ReadOnly.mockReturnValue({ getCode })
  })

  it('fetches bytecode only once for two concurrent consumers of the same implementation', async () => {
    const { result } = renderHook(() => ({ a: useBytecodeComparison(), b: useBytecodeComparison() }))

    await waitFor(() => expect(result.current.a.isLoading).toBe(false))

    expect(getCode).toHaveBeenCalledTimes(1)
    expect(result.current.a.result).toEqual({ isMatch: false })
    expect(result.current.b.result).toEqual({ isMatch: false })
  })

  it('serves the cached result on remount without a second getCode', async () => {
    const first = renderHook(() => useBytecodeComparison())
    await waitFor(() => expect(first.result.current.result).toEqual({ isMatch: false }))
    first.unmount()

    const second = renderHook(() => useBytecodeComparison())
    await waitFor(() => expect(second.result.current.result).toEqual({ isMatch: false }))

    expect(second.result.current.isLoading).toBe(false)
    expect(getCode).toHaveBeenCalledTimes(1)
  })
})
