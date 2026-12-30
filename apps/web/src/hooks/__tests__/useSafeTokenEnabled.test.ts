import type * as ReactModule from 'react'
import type { Context } from 'react'
import { renderHook } from '@/tests/test-utils'
import { useSafeTokenEnabled } from '@/hooks/useSafeTokenEnabled'

// Mainnet has a SAFE token address; Polygon does not
const MAINNET_CHAIN_ID = '1'
const UNSUPPORTED_CHAIN_ID = '137'

let mockIsBlockedCountry: boolean | null = false
let mockSafeLoaded = true
let mockChainId = MAINNET_CHAIN_ID
let mockHasSafeTokenFeature = true

vi.mock('@/components/common/GeoblockingProvider', () => ({
  GeoblockingContext: {
    Provider: ({ children }: { children: React.ReactNode }) => children,
    _currentValue: null,
  },
}))

vi.mock('react', async () => {
  const actualReact = await vi.importActual<typeof ReactModule>('react')

  const { GeoblockingContext } = await import('@/components/common/GeoblockingProvider')
  return {
    ...actualReact,
    useContext: (context: Context<unknown>) => {
      if (context === GeoblockingContext) {
        return mockIsBlockedCountry
      }
      return actualReact.useContext(context)
    },
  }
})

vi.mock('@/hooks/useSafeInfo', () => ({
  default: () => ({ safe: { chainId: mockChainId }, safeLoaded: mockSafeLoaded }),
}))

vi.mock('@/hooks/useChains', () => ({
  useHasFeature: () => mockHasSafeTokenFeature,
}))

describe('useSafeTokenEnabled', () => {
  beforeEach(() => {
    mockIsBlockedCountry = false
    mockSafeLoaded = true
    mockChainId = MAINNET_CHAIN_ID
    mockHasSafeTokenFeature = true
  })

  it('returns true when safe is loaded on a supported chain and not geo-blocked', () => {
    const { result } = renderHook(() => useSafeTokenEnabled())
    expect(result.current).toBe(true)
  })

  it('returns false when the chain has no SAFE token address', () => {
    mockChainId = UNSUPPORTED_CHAIN_ID
    const { result } = renderHook(() => useSafeTokenEnabled())
    expect(result.current).toBe(false)
  })

  it('returns false when the user is geo-blocked', () => {
    mockIsBlockedCountry = true
    const { result } = renderHook(() => useSafeTokenEnabled())
    expect(result.current).toBe(false)
  })

  it('returns false when the safe is not yet loaded', () => {
    mockSafeLoaded = false
    const { result } = renderHook(() => useSafeTokenEnabled())
    expect(result.current).toBe(false)
  })
})
