import { skipToken } from '@reduxjs/toolkit/query'
import { renderHook } from '@/tests/test-utils'
import { getPolicyGuardAddress } from '../../services/policyEngineDeployments'
import * as guardDelayApi from '../../../store/guardDelayApi'
import { usePolicyGuardDelayRead } from '../usePolicyGuardDelayRead'

type GuardDelayQuery = ReturnType<typeof guardDelayApi.useGetGuardDelayQuery>

const SEPOLIA = '11155111'
const GUARD = getPolicyGuardAddress(SEPOLIA)

const mockQuery = (query: Partial<GuardDelayQuery>) =>
  jest.spyOn(guardDelayApi, 'useGetGuardDelayQuery').mockReturnValue(query as GuardDelayQuery)

describe('usePolicyGuardDelayRead', () => {
  afterEach(() => jest.restoreAllMocks())

  it('should return the delay that the guard states', () => {
    mockQuery({ currentData: 600, isError: false })

    const { result } = renderHook(() => usePolicyGuardDelayRead(SEPOLIA, GUARD))

    expect(result.current.delaySeconds).toBe(600)
  })

  it('should return no delay for a known guard, when the read failed', () => {
    mockQuery({ currentData: undefined, isError: true })

    const { result } = renderHook(() => usePolicyGuardDelayRead(SEPOLIA, GUARD))

    expect(result.current).toMatchObject({ delaySeconds: undefined, isError: true })
  })

  it('should read nothing, when no guard is given', () => {
    const query = mockQuery({ currentData: undefined, isError: false })

    renderHook(() => usePolicyGuardDelayRead(SEPOLIA))

    expect(query).toHaveBeenCalledWith(skipToken)
  })
})
