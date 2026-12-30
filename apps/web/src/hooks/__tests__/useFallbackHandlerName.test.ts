import type { Mock } from 'vitest'
import { renderHook } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import {
  getCompatibilityFallbackHandlerDeployment,
  getExtensibleFallbackHandlerDeployment,
  getTokenCallbackHandlerDeployment,
} from '@safe-global/safe-deployments'
import useSafeInfo from '@/hooks/useSafeInfo'
import * as chainHooks from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useTWAPFallbackHandlerAddress } from '@/features/swap/public/hooks/useIsTWAPFallbackHandler'
import { safeInfoBuilder } from '@/tests/builders/safe'
import { TWAP_FALLBACK_HANDLER } from '@/features/swap/public/utils'
import { useFallbackHandlerName } from '../useFallbackHandlerName'

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/features/swap/public/hooks/useIsTWAPFallbackHandler', async () => ({
  ...(await vi.importActual('@/features/swap/public/hooks/useIsTWAPFallbackHandler')),
  useTWAPFallbackHandlerAddress: vi.fn(),
}))

const mockFallbackHandler = (address: string) => {
  ;(useSafeInfo as Mock).mockReturnValue({
    safe: safeInfoBuilder()
      .with({ chainId: '1', fallbackHandler: { value: address } })
      .build(),
  })
}

describe('useFallbackHandlerName', () => {
  beforeEach(() => {
    ;(useTWAPFallbackHandlerAddress as Mock).mockReturnValue(TWAP_FALLBACK_HANDLER)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('names the CompatibilityFallbackHandler', () => {
    mockFallbackHandler(getCompatibilityFallbackHandlerDeployment({ network: '1', version: '1.4.1' })!.defaultAddress)

    const { result } = renderHook(() => useFallbackHandlerName())

    expect(result.current).toBe('CompatibilityFallbackHandler')
  })

  it('names the ExtensibleFallbackHandler', () => {
    mockFallbackHandler(getExtensibleFallbackHandlerDeployment({ network: '1', version: '1.5.0' })!.defaultAddress)

    const { result } = renderHook(() => useFallbackHandlerName())

    expect(result.current).toBe('ExtensibleFallbackHandler')
  })

  it('names the TokenCallbackHandler', () => {
    mockFallbackHandler(getTokenCallbackHandlerDeployment({ network: '1', version: '1.5.0' })!.defaultAddress)
    vi.spyOn(chainHooks, 'useHasFeature').mockImplementation(
      (feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST,
    )

    const { result } = renderHook(() => useFallbackHandlerName())

    expect(result.current).toBe('TokenCallbackHandler')
  })

  it('should, when the chain has the recipient allowlist off, not name the TokenCallbackHandler', () => {
    mockFallbackHandler(getTokenCallbackHandlerDeployment({ network: '1', version: '1.5.0' })!.defaultAddress)
    vi.spyOn(chainHooks, 'useHasFeature').mockReturnValue(false)

    const { result } = renderHook(() => useFallbackHandlerName())

    expect(result.current).toBeUndefined()
  })

  it('returns undefined for an unknown handler', () => {
    mockFallbackHandler(faker.finance.ethereumAddress())

    const { result } = renderHook(() => useFallbackHandlerName())

    expect(result.current).toBeUndefined()
  })
})
