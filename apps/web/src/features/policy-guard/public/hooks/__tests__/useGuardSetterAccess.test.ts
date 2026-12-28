import { skipToken } from '@reduxjs/toolkit/query'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import * as setterPolicyApi from '../../../store/setterPolicyApi'
import { requirePolicy } from '../../services/allowlistConfigurations'
import { SET_GUARD_SELECTOR } from '../../services/guardExit'
import { getPolicyEngineAddress } from '../../services/policyEngineDeployments'
import { useGuardSetterAccess } from '../useGuardSetterAccess'

jest.mock('@/hooks/useSafeInfo')

type SetterPolicyQuery = ReturnType<typeof setterPolicyApi.useGetSetterPolicyQuery>

const SEPOLIA = '11155111'
const POLICY_GUARD = requirePolicy(SEPOLIA, 'SafePolicyGuard')
const refetch = jest.fn()

const mockAnswer = (answer: { currentData?: string; error?: Error }) =>
  jest
    .spyOn(setterPolicyApi, 'useGetSetterPolicyQuery')
    .mockReturnValue({ refetch, ...answer } as unknown as SetterPolicyQuery)

const accessWithGuard = (guard: string | undefined) => {
  const safe = mockSafeInfo({ chainId: SEPOLIA, guard: guard ? { value: guard } : null, txHistoryTag: '7' })
  return { safe, access: renderHook(() => useGuardSetterAccess(SET_GUARD_SELECTOR)).result.current }
}

describe('useGuardSetterAccess', () => {
  afterEach(() => jest.restoreAllMocks())

  it('should, when the policy guard denies the call, refuse it', () => {
    const query = mockAnswer({ currentData: getPolicyEngineAddress(SEPOLIA, 'DenyPolicy') })

    const { safe, access } = accessWithGuard(POLICY_GUARD)

    expect(access).toEqual({ isAllowed: false, isRefused: true, error: undefined, refetch })
    expect(query).toHaveBeenCalledWith({
      chainId: SEPOLIA,
      guardAddress: POLICY_GUARD,
      safeAddress: safe.address.value,
      setterSelector: SET_GUARD_SELECTOR,
      txHistoryTag: '7',
      customRpc: undefined,
    })
  })

  it('should, when an applied removal allows the call, allow it', () => {
    mockAnswer({ currentData: getPolicyEngineAddress(SEPOLIA, 'AllowPolicy') })

    const { access } = accessWithGuard(POLICY_GUARD)

    expect(access).toEqual({ isAllowed: true, isRefused: false, error: undefined, refetch })
  })

  it('should, while the policy guard has not answered, neither allow nor refuse the call', () => {
    mockAnswer({})

    const { access } = accessWithGuard(POLICY_GUARD)

    expect(access).toEqual({ isAllowed: false, isRefused: false, error: undefined, refetch })
  })

  it('should, when the read fails, not allow the call and return the error', () => {
    const error = new Error('rpc down')
    mockAnswer({ error })

    const { access } = accessWithGuard(POLICY_GUARD)

    expect(access).toEqual({ isAllowed: false, isRefused: false, error, refetch })
  })

  it.each([
    ['another guard', fakerChecksummedAddress()],
    ['no guard', undefined],
  ])('should, when the Safe has %s, allow the call without a read', (_, guard) => {
    const query = mockAnswer({})

    const { access } = accessWithGuard(guard)

    expect(access.isAllowed).toBe(true)
    expect(query).toHaveBeenCalledWith(skipToken)
  })
})
