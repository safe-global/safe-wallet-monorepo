import { renderHook } from '@testing-library/react'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetSafeOverviewQuery } from '@/store/api/gateway'
import { useIsWalletProposerOfSafe } from '../../../hooks/useIsWalletProposerOfSafe'
import { usePolicyDetailsBase } from '../../../hooks/usePolicyDetailsBase'
import {
  mockActiveAllowlist,
  mockAllowlistChangePending,
  mockAllowlistPolicy,
  mockPendingAllowlistEdit,
} from '../../../../../public/utils/allowlistPolicies'
import {
  MOCK_ADDRESSES,
  MOCK_SAFES,
  asActivePolicy,
  mockMultiSpenderPolicy,
  mockPendingPolicy,
  mockSpendingLimitPolicy,
} from '../../../../../public/utils/policies'
import { useAllowlistDetails } from '../useAllowlistDetails'

jest.mock('../../../hooks/usePolicyDetailsBase', () => ({ usePolicyDetailsBase: jest.fn() }))
jest.mock('../../../hooks/useIsWalletProposerOfSafe', () => ({ useIsWalletProposerOfSafe: jest.fn() }))
jest.mock('@/store/api/gateway', () => ({ useGetSafeOverviewQuery: jest.fn() }))
const mockUseCurrency = jest.fn()
jest.mock('@/hooks/useCurrency', () => ({ __esModule: true, default: () => mockUseCurrency() }))

const mockUseGetSafeOverviewQuery = useGetSafeOverviewQuery as jest.Mock

const mockUsePolicyDetailsBase = usePolicyDetailsBase as jest.MockedFunction<typeof usePolicyDetailsBase>
const mockUseIsWalletProposerOfSafe = useIsWalletProposerOfSafe as jest.MockedFunction<typeof useIsWalletProposerOfSafe>

const policy = mockActiveAllowlist()

const base = {
  viewer: { address: MOCK_ADDRESSES.bob, isSigner: true },
  safe: { address: policy.safe.address, name: 'Treasury' },
  names: { [MOCK_ADDRESSES.alice]: 'Alice' },
  onConnectWallet: jest.fn(),
}

describe('useAllowlistDetails', () => {
  beforeEach(() => {
    mockUsePolicyDetailsBase.mockReturnValue(base)
    mockUseIsWalletProposerOfSafe.mockReturnValue(undefined)
    mockUseGetSafeOverviewQuery.mockReturnValue({ currentData: undefined })
    mockUseCurrency.mockReturnValue('usd')
  })

  it('names the distinct recipients of the Safe', () => {
    const { result } = renderHook(() => useAllowlistDetails(policy, []))

    expect(mockUsePolicyDetailsBase).toHaveBeenCalledWith(policy.safe, [
      MOCK_ADDRESSES.alice,
      MOCK_ADDRESSES.bob,
      MOCK_ADDRESSES.unresolved,
    ])
    expect(result.current).toMatchObject(base)
  })

  it('should name the recipients an edit removes too, when the row is the change of a live allowlist', () => {
    const edit = asActivePolicy(mockAllowlistPolicy({ data: mockPendingAllowlistEdit().data }))

    renderHook(() => useAllowlistDetails(edit, []))

    expect(mockUsePolicyDetailsBase.mock.calls[0][1]).toContain(MOCK_ADDRESSES.unresolved)
  })

  it('should show the last update as month, day, year and UTC time, when the allowlist has a date', () => {
    const dated = asActivePolicy(mockAllowlistPolicy({ updatedAt: Date.UTC(2026, 5, 24, 3, 35) / 1_000 }))

    const { result } = renderHook(() => useAllowlistDetails(dated, []))

    expect(result.current.overview.lastUpdated).toBe('Jun 24, 2026 · 03:35 UTC')
  })

  it('should show who enforces it and no last update, when the allowlist has no date', () => {
    const undated = asActivePolicy(mockAllowlistPolicy({ updatedAt: undefined }))

    const { result } = renderHook(() => useAllowlistDetails(undated, []))

    expect(result.current.overview).toEqual({ enforcedBy: 'Safe policy contract' })
  })

  it('should, when the wallet is a proposer and no signer of the Safe, mark the viewer as a proposer', () => {
    mockUsePolicyDetailsBase.mockReturnValue({ ...base, viewer: { address: MOCK_ADDRESSES.bob, isSigner: false } })
    mockUseIsWalletProposerOfSafe.mockReturnValue(true)

    const { result } = renderHook(() => useAllowlistDetails(policy, []))

    expect(mockUseIsWalletProposerOfSafe).toHaveBeenLastCalledWith(policy.safe, { skip: false })
    expect(result.current.viewer).toEqual({ address: MOCK_ADDRESSES.bob, isSigner: false, isProposer: true })
  })

  it('should, when the wallet is a signer of the Safe, not look up whether it is a proposer', () => {
    mockUsePolicyDetailsBase.mockReturnValue({ ...base, viewer: { address: MOCK_ADDRESSES.bob, isSigner: true } })

    renderHook(() => useAllowlistDetails(policy, []))

    expect(mockUseIsWalletProposerOfSafe).toHaveBeenLastCalledWith(policy.safe, { skip: true })
  })

  describe('signatures', () => {
    it("reads the Safe's threshold and owner count while a change waits to be applied", () => {
      const changing = mockAllowlistChangePending()
      mockUseGetSafeOverviewQuery.mockReturnValue({
        currentData: { threshold: 2, owners: [{ value: MOCK_ADDRESSES.alice }, { value: MOCK_ADDRESSES.bob }] },
      })

      const { result } = renderHook(() => useAllowlistDetails(changing, []))

      expect(mockUseGetSafeOverviewQuery).toHaveBeenCalledWith({
        chainId: changing.safe.chainId,
        safeAddress: changing.safe.address,
        currency: 'usd',
      })
      expect(result.current.signatures).toEqual({ threshold: 2, owners: 2 })
    })

    it('skips the request until the currency is known', () => {
      mockUseCurrency.mockReturnValue(undefined)

      const { result } = renderHook(() => useAllowlistDetails(mockAllowlistChangePending(), []))

      expect(mockUseGetSafeOverviewQuery).toHaveBeenCalledWith(skipToken)
      expect(result.current.signatures).toBeUndefined()
    })

    it('skips the request when no change is scheduled', () => {
      const { result } = renderHook(() => useAllowlistDetails(policy, []))

      expect(mockUseGetSafeOverviewQuery).toHaveBeenCalledWith(skipToken)
      expect(result.current.signatures).toBeUndefined()
    })
  })

  describe('uncovered spending limits', () => {
    const uncovered = asActivePolicy(mockAllowlistPolicy({ spendingLimitsCovered: false }))
    const treasuryLimit = asActivePolicy(mockSpendingLimitPolicy())

    it("counts every allowance of the Safe's active spending limits", () => {
      const { result } = renderHook(() =>
        useAllowlistDetails(uncovered, [treasuryLimit, asActivePolicy(mockMultiSpenderPolicy())]),
      )

      expect(result.current.uncoveredSpendingLimitCount).toBe(6)
    })

    it('leaves out the allowances of a deregistered spender', () => {
      const multi = mockMultiSpenderPolicy()
      const [alice, bob, ...rest] = multi.data.spenders
      const withDeregisteredBob = asActivePolicy({
        ...multi,
        data: { spenders: [{ ...alice, isActive: true }, { ...bob, isActive: false }, ...rest] },
      })

      const { result } = renderHook(() => useAllowlistDetails(uncovered, [withDeregisteredBob]))

      expect(result.current.uncoveredSpendingLimitCount).toBe(3)
    })

    it('matches the Safe address case-insensitively', () => {
      const lowercased = asActivePolicy(
        mockSpendingLimitPolicy({
          safe: { ...MOCK_SAFES.treasury, address: MOCK_SAFES.treasury.address.toLowerCase() },
        }),
      )

      const { result } = renderHook(() => useAllowlistDetails(uncovered, [lowercased]))

      expect(result.current.uncoveredSpendingLimitCount).toBe(2)
    })

    it.each([
      ['on another Safe', asActivePolicy(mockSpendingLimitPolicy({ safe: MOCK_SAFES.payroll }))],
      [
        'on the same address on another chain',
        asActivePolicy(mockSpendingLimitPolicy({ safe: { ...MOCK_SAFES.treasury, chainId: '137' } })),
      ],
      ['whose module is not enabled', asActivePolicy(mockSpendingLimitPolicy({ enabled: false }))],
      ['that is still pending', mockPendingPolicy({ safe: MOCK_SAFES.treasury })],
    ])('leaves out a spending limit %s', (_, other) => {
      const { result } = renderHook(() => useAllowlistDetails(uncovered, [other]))

      expect(result.current.uncoveredSpendingLimitCount).toBe(0)
    })

    it('counts nothing when the guard also covers module transactions', () => {
      const { result } = renderHook(() => useAllowlistDetails(policy, [treasuryLimit]))

      expect(result.current.uncoveredSpendingLimitCount).toBeUndefined()
    })
  })
})
