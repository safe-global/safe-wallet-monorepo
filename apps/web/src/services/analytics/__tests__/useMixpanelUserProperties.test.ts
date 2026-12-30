import type { Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import { faker } from '@faker-js/faker'
import { useMixpanelUserProperties } from '../useMixpanelUserProperties'
import { MixpanelUserProperty } from '@/services/analytics/mixpanel-events'

// Mock dependencies
vi.mock('@/hooks/useChains', () => ({
  useChain: vi.fn((chainId: string) => {
    const chains: Record<string, { chainName: string; chainId: string }> = {
      '1': { chainName: 'Ethereum', chainId: '1' },
      '137': { chainName: 'Polygon', chainId: '137' },
    }
    return chains[chainId] || null
  }),
}))

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(),
}))

vi.mock('@/store', () => ({
  useAppSelector: vi.fn(() => ({
    data: {
      results: [
        {
          type: 'TRANSACTION',
          transaction: {
            id: 'tx2',
            timestamp: 1672531200000, // Jan 1, 2023 (most recent first)
          },
        },
        {
          type: 'TRANSACTION',
          transaction: {
            id: 'tx1',
            timestamp: 1640995200000, // Jan 1, 2022
          },
        },
      ],
    },
  })),
}))

vi.mock('@/utils/transaction-guards', () => ({
  isTransactionListItem: vi.fn((item) => item.type === 'TRANSACTION'),
}))

vi.mock('@/features/myAccounts/public/hooks/useNetworksOfSafe', () => ({
  useNetworksOfSafe: vi.fn(() => ['ethereum', 'polygon']),
}))

vi.mock('@/hooks/useIsSafeOwner', () => ({
  default: vi.fn(() => false),
}))

describe('useMixpanelUserProperties', () => {
  // Generate test addresses
  const safeAddress = faker.finance.ethereumAddress()
  const owner1Address = faker.finance.ethereumAddress()
  const owner2Address = faker.finance.ethereumAddress()

  // Update mocks with generated addresses
  beforeEach(async () => {
    const useSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
    useSafeInfo.mockReturnValue({
      safe: {
        address: { value: safeAddress },
        version: '1.3.0',
        owners: [{ value: owner1Address }, { value: owner2Address }],
        threshold: 2,
        nonce: 42,
        chainId: '1',
      },
      safeLoaded: true,
    })
  })

  it('should return correct user properties', () => {
    const { result } = renderHook(() => useMixpanelUserProperties())

    expect(result.current).toEqual({
      properties: {
        [MixpanelUserProperty.SAFE_ADDRESS]: safeAddress,
        [MixpanelUserProperty.SAFE_VERSION]: '1.3.0',
        [MixpanelUserProperty.NUM_SIGNERS]: 2,
        [MixpanelUserProperty.THRESHOLD]: 2,
        [MixpanelUserProperty.TOTAL_TX_COUNT]: 42,
        [MixpanelUserProperty.LAST_TX_AT]: new Date(1672531200000).toISOString(),
        [MixpanelUserProperty.NETWORKS]: ['ethereum', 'polygon'],
        [MixpanelUserProperty.IS_OWNER]: false,
      },
      networks: ['ethereum', 'polygon'],
    })
  })

  it('should return null when safe is not loaded', async () => {
    const useSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
    useSafeInfo.mockReturnValueOnce({
      safe: null,
      safeLoaded: false,
    })

    const { result } = renderHook(() => useMixpanelUserProperties())

    expect(result.current).toBeNull()
  })

  it('should handle safe without version', async () => {
    const useSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
    useSafeInfo.mockReturnValueOnce({
      safe: {
        address: { value: safeAddress },
        version: null,
        owners: [{ value: owner1Address }],
        threshold: 1,
        nonce: 5,
        chainId: '1',
      },
      safeLoaded: true,
    })

    const { result } = renderHook(() => useMixpanelUserProperties())

    expect(result.current?.properties[MixpanelUserProperty.SAFE_VERSION]).toBe('unknown')
  })

  it('should handle empty transaction history', async () => {
    const useSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
    useSafeInfo.mockReturnValueOnce({
      safe: {
        address: { value: safeAddress },
        version: '1.3.0',
        owners: [{ value: owner1Address }],
        threshold: 1,
        nonce: 10, // nonce is still used for total_tx_count
        chainId: '1',
      },
      safeLoaded: true,
    })

    const { useAppSelector } = await import('@/store')
    vi.mocked(useAppSelector).mockReturnValueOnce({
      data: {
        results: [], // empty transaction history
      },
    })

    const { result } = renderHook(() => useMixpanelUserProperties())

    expect(result.current?.properties[MixpanelUserProperty.TOTAL_TX_COUNT]).toBe(10) // from nonce
    expect(result.current?.properties[MixpanelUserProperty.LAST_TX_AT]).toBeNull() // from empty tx history
  })

  it('should fallback to current chain when useNetworksOfSafe returns empty array', async () => {
    const { useNetworksOfSafe } = await import('@/features/myAccounts/public/hooks/useNetworksOfSafe')
    vi.mocked(useNetworksOfSafe).mockReturnValueOnce([])

    const { result } = renderHook(() => useMixpanelUserProperties())

    expect(result.current?.networks).toEqual(['Ethereum'])
  })
})
