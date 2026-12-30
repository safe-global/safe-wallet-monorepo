import type { JsonRpcProvider } from 'ethers'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { mockChainId } from '@/tests/mocks/hooks'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { getRecoveryModuleAddresses } from '../../../services/delay-modifier'
import { useIsRecoverySupported } from '../useIsRecoverySupported'
import { useRecoveryModules } from '../useRecoveryModules'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/wallets/web3ReadOnly')
jest.mock('../useIsRecoverySupported')
jest.mock('../../../services/delay-modifier')

const SEPOLIA = '11155111'
const RECOVERY_MODULE = fakerChecksummedAddress()
const provider = {} as JsonRpcProvider

const mockRead = jest.mocked(getRecoveryModuleAddresses)

describe('useRecoveryModules', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockChainId(SEPOLIA)
    jest.mocked(useWeb3ReadOnly).mockReturnValue(provider)
    jest.mocked(useIsRecoverySupported).mockReturnValue(true)
  })

  it('returns the recovery modules among the given ones', async () => {
    const modules = [{ value: RECOVERY_MODULE }, { value: fakerChecksummedAddress() }]
    mockRead.mockResolvedValue([RECOVERY_MODULE])

    const { result } = renderHook(() => useRecoveryModules(modules))

    expect(result.current.recoveryModules).toBeUndefined()
    await waitFor(() => expect(result.current.recoveryModules).toEqual([RECOVERY_MODULE]))
    expect(mockRead).toHaveBeenCalledWith(SEPOLIA, modules, provider)
  })

  it('reads once while the modules stay the same in a new array', async () => {
    mockRead.mockResolvedValue([])

    const { result, rerender } = renderHook(() => useRecoveryModules([{ value: RECOVERY_MODULE }]))
    await waitFor(() => expect(result.current.recoveryModules).toEqual([]))
    rerender()

    expect(mockRead).toHaveBeenCalledTimes(1)
  })

  it('reads again when the modules change', async () => {
    mockRead.mockResolvedValueOnce([]).mockResolvedValueOnce([RECOVERY_MODULE])
    const other = { value: fakerChecksummedAddress() }

    const { result, rerender } = renderHook(({ modules }) => useRecoveryModules(modules), {
      initialProps: { modules: [other] },
    })
    await waitFor(() => expect(result.current.recoveryModules).toEqual([]))
    rerender({ modules: [other, { value: RECOVERY_MODULE }] })

    await waitFor(() => expect(result.current.recoveryModules).toEqual([RECOVERY_MODULE]))
  })

  it('returns none without a read when there are no modules', () => {
    const { result } = renderHook(() => useRecoveryModules([]))

    expect(result.current.recoveryModules).toEqual([])
    expect(mockRead).not.toHaveBeenCalled()
  })

  it('returns none without a read when the chain has recovery off', () => {
    jest.mocked(useIsRecoverySupported).mockReturnValue(false)

    const { result } = renderHook(() => useRecoveryModules([{ value: RECOVERY_MODULE }]))

    expect(result.current.recoveryModules).toEqual([])
    expect(mockRead).not.toHaveBeenCalled()
  })

  it('reports a failed read and reads again on refetch', async () => {
    mockRead.mockRejectedValueOnce(new Error('RPC is down')).mockResolvedValueOnce([RECOVERY_MODULE])

    const { result } = renderHook(() => useRecoveryModules([{ value: RECOVERY_MODULE }]))
    await waitFor(() => expect(result.current.error?.message).toBe('RPC is down'))
    act(() => result.current.refetch())

    await waitFor(() => expect(result.current.recoveryModules).toEqual([RECOVERY_MODULE]))
    expect(result.current.error).toBeUndefined()
  })
})
