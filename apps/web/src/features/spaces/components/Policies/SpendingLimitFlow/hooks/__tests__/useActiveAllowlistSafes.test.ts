import { renderHook } from '@testing-library/react'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { chainBuilder } from '@/tests/builders/chains'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { MOCK_SAFES } from '../../../../../public/utils/policies'
import {
  MODULE_GUARD_ONLY,
  TRANSACTION_GUARD_ONLY,
  mockGuardExitDto,
  mockSpendingLimitDto,
  mockTreasuryAllowlistDtos,
} from '../../../mocks/activePolicies'
import { useActiveAllowlistSafes } from '../useActiveAllowlistSafes'

const SPACE_ID = '11111111-1111-1111-1111-111111111111'

const mockActivePoliciesQuery = jest.fn()

jest.mock('../../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: () => SPACE_ID }))
jest.mock('@/store', () => ({ useAppSelector: () => true }))
jest.mock('@/store/authSlice', () => ({ isAuthenticated: 'isAuthenticated' }))
jest.mock('@/store/api/gateway/spacePolicies', () => ({
  useSpacePoliciesGetActivePoliciesV1Query: (...args: unknown[]) => mockActivePoliciesQuery(...args),
}))
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({
    configs: [
      chainBuilder()
        .with({ chainId: MOCK_SAFES.treasury.chainId, features: [FEATURES.POLICY_RECIPIENT_ALLOWLIST] })
        .build(),
    ],
  }),
}))

describe('useActiveAllowlistSafes', () => {
  it('should, when a Safe has an allowlist in force, list that Safe', () => {
    mockActivePoliciesQuery.mockReturnValue({ currentData: mockTreasuryAllowlistDtos(), isLoading: false })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current).toEqual({ safes: [MOCK_SAFES.treasury], isLoading: false })
  })

  it('should, when the guard of the allowlist is only in the transaction slot, still list the Safe', () => {
    mockActivePoliciesQuery.mockReturnValue({
      currentData: mockTreasuryAllowlistDtos(TRANSACTION_GUARD_ONLY),
      isLoading: false,
    })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current.safes).toEqual([MOCK_SAFES.treasury])
  })

  it('should, when the module slot holds a different guard than the transaction slot, still list the Safe', () => {
    const otherGuard = { policyContract: fakerChecksummedAddress(), safePolicyGuard: fakerChecksummedAddress() }
    mockActivePoliciesQuery.mockReturnValue({
      currentData: mockTreasuryAllowlistDtos({ ...TRANSACTION_GUARD_ONLY, moduleGuard: otherGuard }),
      isLoading: false,
    })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current.safes).toEqual([MOCK_SAFES.treasury])
  })

  it('should, when the guard of the allowlist is not in the transaction slot, not list the Safe', () => {
    mockActivePoliciesQuery.mockReturnValue({
      currentData: mockTreasuryAllowlistDtos(MODULE_GUARD_ONLY),
      isLoading: false,
    })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current.safes).toEqual([])
  })

  it('should, when an applied removal waits for the guard to come off, list the Safe', () => {
    mockActivePoliciesQuery.mockReturnValue({ currentData: [mockGuardExitDto()], isLoading: false })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current.safes).toEqual([MOCK_SAFES.treasury])
  })

  it('should, when the Safes have only other policies, list no Safe', () => {
    mockActivePoliciesQuery.mockReturnValue({ currentData: [mockSpendingLimitDto()], isLoading: false })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current.safes).toEqual([])
  })

  it('should, while the policies load, say so and list no Safe', () => {
    mockActivePoliciesQuery.mockReturnValue({ currentData: undefined, isLoading: true })

    const { result } = renderHook(() => useActiveAllowlistSafes())

    expect(result.current).toEqual({ safes: [], isLoading: true })
  })
})
