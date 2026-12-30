import type * as EthersModule from 'ethers'
import type { MockedFunction } from 'vitest'
import { renderHook } from '@testing-library/react'
import useIsStakingBannerVisible from './useIsStakingBannerVisible'

vi.mock('@/features/stake/public/hooks/useIsStakingBannerEnabled', () => ({
  default: vi.fn(),
}))
import useIsStakingBannerEnabled from '@/features/stake/public/hooks/useIsStakingBannerEnabled'

vi.mock('@/hooks/useBalances', () => ({
  default: vi.fn(),
}))
import useBalances from '@/hooks/useBalances'

vi.mock('@/hooks/useSanctionedAddress', () => ({
  useSanctionedAddress: vi.fn(),
}))
import { useSanctionedAddress } from '@/hooks/useSanctionedAddress'

// `ethers/formatUnits` is used unchanged – we just re‑export it so Vitest can spy if you ever need to
vi.mock('ethers', async () => {
  const real = await vi.importActual<typeof EthersModule>('ethers')
  return { ...real }
})

const nativeBalance = (
  etherAmount: number, // human‑readable ETH
  decimals = 18,
) => ({
  balance: (BigInt(etherAmount) * 10n ** BigInt(decimals)).toString(),
  tokenInfo: { type: 'NATIVE_TOKEN', decimals },
})

const mockIsEnabled = useIsStakingBannerEnabled as MockedFunction<typeof useIsStakingBannerEnabled>
const mockBalances = useBalances as MockedFunction<any>
const mockSanctions = useSanctionedAddress as MockedFunction<(f: boolean) => string | undefined>

describe('useIsStakingBannerVisible', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    // sensible happy‑path defaults for every test
    mockIsEnabled.mockReturnValue(true)
    mockSanctions.mockReturnValue(undefined)
    mockBalances.mockReturnValue({
      balances: { items: [nativeBalance(32)] }, // exactly the min
    })
  })

  it('returns TRUE when the feature is enabled, wallet is not sanctioned, and balance ≥ 32 ETH', () => {
    const { result } = renderHook(() => useIsStakingBannerVisible())
    expect(result.current).toBe(true)
  })

  it('returns FALSE when the feature‑flag is off', () => {
    mockIsEnabled.mockReturnValue(false)

    const { result } = renderHook(() => useIsStakingBannerVisible())
    expect(result.current).toBe(false)
  })

  it('returns FALSE for a sanctioned wallet', () => {
    mockSanctions.mockReturnValue('0xDEADbeEf')

    const { result } = renderHook(() => useIsStakingBannerVisible())
    expect(result.current).toBe(false)
  })

  it('returns FALSE when the wallet has no native‑token entry at all', () => {
    mockBalances.mockReturnValue({ balances: { items: [] } })

    const { result } = renderHook(() => useIsStakingBannerVisible())
    expect(result.current).toBe(false)
  })

  it('returns FALSE when the native‑token balance is below the 32 ETH threshold', () => {
    mockBalances.mockReturnValue({
      balances: { items: [nativeBalance(31)] },
    })

    const { result } = renderHook(() => useIsStakingBannerVisible())
    expect(result.current).toBe(false)
  })
})
