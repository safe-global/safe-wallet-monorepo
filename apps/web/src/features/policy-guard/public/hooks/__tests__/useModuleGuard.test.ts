import { skipToken } from '@reduxjs/toolkit/query'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import * as useChains from '@/hooks/useChains'
import * as useSafeInfo from '@/hooks/useSafeInfo'
import { initialState as settingsInitialState } from '@/store/settingsSlice'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import * as guardSlotsApi from '../../../store/guardSlotsApi'
import { useModuleGuard } from '../useModuleGuard'

type GuardSlotsQuery = ReturnType<typeof guardSlotsApi.useGetGuardSlotsQuery>

describe('useModuleGuard', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(useChains, 'default').mockReturnValue({ configs: [], loading: false })
  })

  it('should, when the storage of the Safe holds a module guard, return its address', () => {
    const moduleGuard = fakerChecksummedAddress()
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0', txHistoryTag: '7' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    const refetch = jest.fn()
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: { txGuard: ZERO_ADDRESS, moduleGuard },
      isFetching: false,
      refetch,
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current).toEqual({ isSupported: true, moduleGuard, isLoading: false, error: undefined, refetch })
    expect(query).toHaveBeenCalledWith({
      chainId: safe.chainId,
      safeAddress: safe.address.value,
      txHistoryTag: '7',
      customRpc: undefined,
    })
  })

  it('should, when the module guard slot holds the zero address, return no module guard', () => {
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: { txGuard: fakerChecksummedAddress(), moduleGuard: ZERO_ADDRESS },
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current.isSupported).toBe(true)
    expect(result.current.moduleGuard).toBeUndefined()
    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBeUndefined()
  })

  it('should, when the read is in progress, report that it is loading', () => {
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      isFetching: true,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current.isLoading).toBe(true)
    expect(result.current.moduleGuard).toBeUndefined()
    expect(result.current.error).toBeUndefined()
  })

  it('should, when the chain list is still loading, wait with the read and report that it is loading', () => {
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(useChains, 'default').mockReturnValue({ configs: [], loading: true })
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      isUninitialized: true,
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(query).toHaveBeenCalledWith(skipToken)
    expect(result.current.isLoading).toBe(true)
    expect(result.current.error).toBeUndefined()
  })

  it('should, when the chain list is still loading and the Safe has a version below 1.5.0, not report that it is loading', () => {
    const safe = extendedSafeInfoBuilder().with({ version: '1.4.1' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(useChains, 'default').mockReturnValue({ configs: [], loading: true })
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      isUninitialized: true,
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(query).toHaveBeenCalledWith(skipToken)
    expect(result.current.isLoading).toBe(false)
  })

  it('should, when the chain list fails to load, return the error of the read', () => {
    const readError = new Error('Chain config not found')
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(useChains, 'default').mockReturnValue({ configs: [], error: 'Failed to fetch', loading: false })
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      error: readError,
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(query).toHaveBeenCalledWith(expect.objectContaining({ chainId: safe.chainId }))
    expect(result.current.error).toBe(readError)
    expect(result.current.isLoading).toBe(false)
  })

  it('should, when the read fails, return the error', () => {
    const readError = new Error('The RPC did not answer')
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      error: readError,
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current.error).toBe(readError)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.moduleGuard).toBeUndefined()
  })

  it('should, when a new read fails after a successful read, keep the module guard and return no error', () => {
    const moduleGuard = fakerChecksummedAddress()
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: { txGuard: ZERO_ADDRESS, moduleGuard },
      error: new Error('The RPC did not answer'),
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current.moduleGuard).toBe(moduleGuard)
    expect(result.current.error).toBeUndefined()
  })

  it('should, when the user set a custom RPC for the chain of the Safe, read with that RPC', () => {
    const safe = extendedSafeInfoBuilder().with({ chainId: '11155111', version: '1.5.0', txHistoryTag: '7' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      isFetching: true,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    renderHook(() => useModuleGuard(), {
      initialReduxState: {
        settings: {
          ...settingsInitialState,
          env: { ...settingsInitialState.env, rpc: { '11155111': 'https://custom.rpc' } },
        },
      },
    })

    expect(query).toHaveBeenCalledWith({
      chainId: '11155111',
      safeAddress: safe.address.value,
      txHistoryTag: '7',
      customRpc: 'https://custom.rpc',
    })
  })

  it('should, when the Safe has a version below 1.5.0, skip the read and report no support', () => {
    const safe = extendedSafeInfoBuilder().with({ version: '1.4.1' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
      safeError: undefined,
    })
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current.isSupported).toBe(false)
    expect(result.current.isLoading).toBe(false)
    expect(query).toHaveBeenCalledWith(skipToken)
  })

  it('should, when the Safe is not loaded, skip the read and report no support', () => {
    const safe = extendedSafeInfoBuilder().with({ version: '1.5.0' }).build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safe,
      safeAddress: '',
      safeLoaded: false,
      safeLoading: true,
      safeError: undefined,
    })
    const query = jest.spyOn(guardSlotsApi, 'useGetGuardSlotsQuery').mockReturnValue({
      currentData: undefined,
      isFetching: false,
      refetch: jest.fn(),
    } as unknown as GuardSlotsQuery)

    const { result } = renderHook(() => useModuleGuard())

    expect(result.current.isSupported).toBe(false)
    expect(query).toHaveBeenCalledWith(skipToken)
  })
})
