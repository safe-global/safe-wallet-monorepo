import type { Delay } from '@gnosis.pm/zodiac'
import type { JsonRpcProvider } from 'ethers'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { getLatestSpendingLimitAddress } from '@/features/spending-limits/public/services/spendingLimitDeployments'
import { getRecoveryDelayModifiers } from '../../../services/delay-modifier'
import { useIsRecoverySupported } from '../useIsRecoverySupported'
import { useRecoveryCheck } from '../useRecoveryCheck'

jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/wallets/web3ReadOnly')
jest.mock('../useIsRecoverySupported')
jest.mock('../../../services/delay-modifier')

const provider = {} as JsonRpcProvider
const RECOVERY = [{} as Delay]
const MODULE = fakerChecksummedAddress()
const CHAIN_ID = '1'
const SPENDING_LIMIT_MODULE = getLatestSpendingLimitAddress(CHAIN_ID) as string

const mockRead = jest.mocked(getRecoveryDelayModifiers)

const loadSafe = (modules: string[] | null, safeLoaded = true) => {
  const safe = extendedSafeInfoBuilder()
    .with({ chainId: CHAIN_ID, modules: modules && modules.map((value) => ({ value })) })
    .build()
  jest
    .mocked(useSafeInfo)
    .mockImplementation(() => ({ safe, safeAddress: safe.address.value, safeLoaded, safeLoading: !safeLoaded }))
  return safe
}

describe('useRecoveryCheck', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useWeb3ReadOnly).mockReturnValue(provider)
    jest.mocked(useIsRecoverySupported).mockReturnValue(true)
  })

  it.each([
    ['on when one of the modules is a recovery module', [MODULE, fakerChecksummedAddress()], RECOVERY, true],
    ['on when the Safe has the spending limit and a recovery module', [SPENDING_LIMIT_MODULE, MODULE], RECOVERY, true],
    ['off when the Safe has only other modules', [MODULE, fakerChecksummedAddress()], [], false],
  ])('says that recovery is %s', async (_, enabledModules, delayModifiers, hasRecovery) => {
    const { chainId, modules } = loadSafe(enabledModules)
    mockRead.mockResolvedValue(delayModifiers)

    const { result } = renderHook(() => useRecoveryCheck({ skip: false }))

    expect(result.current.hasRecovery).toBeUndefined()
    await waitFor(() => expect(result.current.hasRecovery).toBe(hasRecovery))
    expect(mockRead).toHaveBeenCalledWith(chainId, modules, provider)
  })

  it('reads again only when the modules change, not on every poll of the Safe', async () => {
    const safe = loadSafe([MODULE])
    mockRead.mockResolvedValueOnce([]).mockResolvedValueOnce(RECOVERY)
    const { result, rerender } = renderHook(() => useRecoveryCheck({ skip: false }))
    await waitFor(() => expect(result.current.hasRecovery).toBe(false))

    safe.modules = [{ value: MODULE }]
    rerender()
    expect(mockRead).toHaveBeenCalledTimes(1)

    safe.modules = [{ value: MODULE }, { value: fakerChecksummedAddress() }]
    rerender()
    await waitFor(() => expect(result.current.hasRecovery).toBe(true))
  })

  it.each([
    ['the Safe has no modules', null, true],
    ['the spending limit is the only module', [SPENDING_LIMIT_MODULE], true],
    ['the chain has recovery off', [MODULE], false],
  ])('says without a read that recovery is off when %s', (_, modules, isSupported) => {
    loadSafe(modules)
    jest.mocked(useIsRecoverySupported).mockReturnValue(isSupported)

    const { result } = renderHook(() => useRecoveryCheck({ skip: false }))

    expect(result.current.hasRecovery).toBe(false)
    expect(mockRead).not.toHaveBeenCalled()
  })

  it('says nothing until the Safe is loaded', () => {
    loadSafe(null, false)

    const { result } = renderHook(() => useRecoveryCheck({ skip: false }))

    expect(result.current.hasRecovery).toBeUndefined()
  })

  it('does not read while skipped', () => {
    loadSafe([MODULE])

    const { result } = renderHook(() => useRecoveryCheck({ skip: true }))

    expect(result.current.hasRecovery).toBeUndefined()
    expect(mockRead).not.toHaveBeenCalled()
  })

  it('reports a failed read and reads again on refetch', async () => {
    loadSafe([MODULE])
    mockRead.mockRejectedValueOnce(new Error('RPC is down')).mockResolvedValueOnce(RECOVERY)

    const { result } = renderHook(() => useRecoveryCheck({ skip: false }))
    await waitFor(() => expect(result.current.isError).toBe(true))
    act(() => result.current.refetch())

    await waitFor(() => expect(result.current.hasRecovery).toBe(true))
    expect(result.current.isError).toBe(false)
  })
})
