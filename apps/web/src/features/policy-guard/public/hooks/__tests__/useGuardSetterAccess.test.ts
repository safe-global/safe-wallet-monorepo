import { skipToken } from '@reduxjs/toolkit/query'
import { POLLING_INTERVAL } from '@/config/constants'
import { initialState as settingsInitialState } from '@/store/settingsSlice'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { act, fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import * as setterPolicyApi from '../../../store/setterPolicyApi'
import { requirePolicy } from '../../services/allowlistConfigurations'
import { SET_GUARD_SELECTOR } from '../../services/guardExit'
import { useGuardSetterAccess } from '../useGuardSetterAccess'

jest.mock('@/hooks/useSafeInfo')

type SetterPolicyQuery = ReturnType<typeof setterPolicyApi.useGetSetterPolicyQuery>

const SEPOLIA = '11155111'
const CUSTOM_RPC = 'https://custom.rpc'
const POLICY_GUARD = requirePolicy(SEPOLIA, 'SafePolicyGuard')
const DENIED = { currentData: requirePolicy(SEPOLIA, 'DenyPolicy') }
const ALLOWED = { currentData: requirePolicy(SEPOLIA, 'AllowPolicy') }
const FAILED = { error: new Error('rpc down') }
const refetch = jest.fn()

const mockAnswer = (answer: { currentData?: string; error?: Error; isFetching?: boolean }) =>
  jest
    .spyOn(setterPolicyApi, 'useGetSetterPolicyQuery')
    .mockReturnValue({ refetch, isFetching: false, ...answer } as unknown as SetterPolicyQuery)

const renderAccess = (transactionGuard: string | undefined = POLICY_GUARD) => {
  const safe = mockSafeInfo({ chainId: SEPOLIA, txHistoryTag: '7' })
  const hook = renderHook(() => useGuardSetterAccess(SET_GUARD_SELECTOR, transactionGuard), {
    initialReduxState: {
      settings: { ...settingsInitialState, env: { ...settingsInitialState.env, rpc: { [SEPOLIA]: CUSTOM_RPC } } },
    },
  })
  return { safe, ...hook }
}

const passRereads = (count: number) => {
  for (let index = 0; index < count; index++) {
    act(() => jest.advanceTimersByTime(POLLING_INTERVAL))
  }
}

describe('useGuardSetterAccess', () => {
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: false })
    refetch.mockReset()
  })

  afterEach(() => jest.restoreAllMocks())

  it('should ask the policy guard about the call of the Safe to itself, through the custom RPC', () => {
    const query = mockAnswer(ALLOWED)

    const { safe } = renderAccess()

    expect(query).toHaveBeenCalledWith({
      chainId: SEPOLIA,
      guardAddress: POLICY_GUARD,
      safeAddress: safe.address.value,
      setterSelector: SET_GUARD_SELECTOR,
      txHistoryTag: '7',
      customRpc: CUSTOM_RPC,
    })
  })

  it.each([
    ['the policy guard denies the call', DENIED, 'refused'],
    ['an applied removal allows the call', ALLOWED, 'allowed'],
    ['the policy guard has not answered', { isFetching: true }, 'checking'],
    ['the read fails', FAILED, 'failed'],
    ['a failed read runs again', { ...FAILED, isFetching: true }, 'checking'],
    ['a new read fails after an answer', { ...DENIED, ...FAILED }, 'refused'],
  ])('should, when %s, answer accordingly', (_, answer, status) => {
    mockAnswer(answer)

    expect(renderAccess().result.current).toEqual({ status, refetch })
  })

  it('should, when a refusal came from a node behind the applied removal, read again and allow the call', () => {
    mockAnswer(DENIED)
    refetch.mockImplementation(() => mockAnswer(ALLOWED))
    const { result } = renderAccess()
    expect(result.current.status).toBe('refused')

    passRereads(1)

    expect(result.current.status).toBe('allowed')
  })

  it.each([
    ['refusal', DENIED],
    ['failure', FAILED],
  ])('should, when a %s lasts, stop reading after three more reads', (_, answer) => {
    mockAnswer(answer)
    renderAccess()

    passRereads(5)

    expect(refetch).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['another guard', fakerChecksummedAddress()],
    ['no guard', ''],
  ])('should, when the Safe has %s, allow the call without a read', (_, guard) => {
    const query = mockAnswer({})

    expect(renderAccess(guard).result.current.status).toBe('allowed')
    expect(query).toHaveBeenCalledWith(skipToken)
  })
})
