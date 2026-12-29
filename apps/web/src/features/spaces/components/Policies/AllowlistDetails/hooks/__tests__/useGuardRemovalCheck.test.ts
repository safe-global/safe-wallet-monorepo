import { renderHook } from '@/tests/test-utils'
import { usePolicyGuard, type UsePolicyGuardResult } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import type { PolicyGuardState } from '@/features/policy-guard/public/types'
import {
  POLICY_GUARD,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
} from '../../../../../public/utils/allowlistPolicies'
import { useGuardRemovalCheck } from '../useGuardRemovalCheck'

jest.mock('@/features/policy-guard/public/hooks/usePolicyGuard', () => ({ usePolicyGuard: jest.fn() }))

const mockUsePolicyGuard = jest.mocked(usePolicyGuard)

const OTHER_GUARD = '0x9fC3dA866e7DF3a1c57adE1a97c9f00a70f010c8'

const guardRead = (result: Partial<UsePolicyGuardResult> = {}) =>
  mockUsePolicyGuard.mockReturnValue({ isLoading: false, isRetrying: false, refetch: jest.fn(), ...result })

const SLOTS_WITHOUT_ANOTHER_GUARD: [string, PolicyGuardState][] = [
  ['hold the policy guard', { status: 'known', guardAddress: POLICY_GUARD }],
  [
    'hold the policy guard in one of them',
    { status: 'partial', missingSlot: 'transaction', guardAddress: POLICY_GUARD },
  ],
  ['are empty', { status: 'none' }],
]

describe('useGuardRemovalCheck', () => {
  it('should read no guard slots, when the allowlist is not waiting for the guard removal', () => {
    guardRead({ state: { status: 'known', guardAddress: POLICY_GUARD } })

    const { result } = renderHook(() => useGuardRemovalCheck(mockActiveAllowlist()))

    expect(result.current).toBeUndefined()
    expect(mockUsePolicyGuard).toHaveBeenLastCalledWith(undefined)
  })

  it('should read the guard slots of the Safe whose guard waits to come off', () => {
    const policy = mockAllowlistAwaitingGuardRemoval()
    guardRead()

    renderHook(() => useGuardRemovalCheck(policy))

    expect(mockUsePolicyGuard).toHaveBeenLastCalledWith({
      chainId: policy.safe.chainId,
      safeAddress: policy.safe.address,
    })
  })

  it.each([
    ['transaction', 'other-transaction-guard'],
    ['module', 'other-module-guard'],
  ] as const)(
    'should name the slot of the guard that would be removed too, when the %s slot holds a guard that is not the policy guard',
    (slot, check) => {
      guardRead({ state: { status: 'unknown', foreignGuards: [{ slot, address: OTHER_GUARD }] } })

      const { result } = renderHook(() => useGuardRemovalCheck(mockAllowlistAwaitingGuardRemoval()))

      expect(result.current).toBe(check)
    },
  )

  it('should say that only other guards are left, when both slots hold a guard that is not the policy guard', () => {
    guardRead({
      state: {
        status: 'unknown',
        foreignGuards: [
          { slot: 'transaction', address: OTHER_GUARD },
          { slot: 'module', address: OTHER_GUARD },
        ],
      },
    })

    const { result } = renderHook(() => useGuardRemovalCheck(mockAllowlistAwaitingGuardRemoval()))

    expect(result.current).toBe('other-guards')
  })

  it.each(SLOTS_WITHOUT_ANOTHER_GUARD)('should let the guard be removed, when the slots %s', (_, state) => {
    guardRead({ state })

    const { result } = renderHook(() => useGuardRemovalCheck(mockAllowlistAwaitingGuardRemoval()))

    expect(result.current).toBe('ok')
  })

  it.each([
    ['are still being read', { isLoading: true }],
    ['are being read again after a failed read', { error: new Error('rpc down'), isRetrying: true }],
  ])('should say the check is still loading, when the slots %s', (_, read) => {
    guardRead(read)

    const { result } = renderHook(() => useGuardRemovalCheck(mockAllowlistAwaitingGuardRemoval()))

    expect(result.current).toBe('loading')
  })

  it.each([
    ['could not be read', { error: new Error('rpc down') }],
    ['were not read because the version of the Safe is not supported', { state: { status: 'unsupported' } as const }],
    ['were not read because the allowlist is not available for the Safe', {}],
  ])('should say the check failed, when the slots %s', (_, read) => {
    guardRead(read)

    const { result } = renderHook(() => useGuardRemovalCheck(mockAllowlistAwaitingGuardRemoval()))

    expect(result.current).toBe('failed')
  })
})
