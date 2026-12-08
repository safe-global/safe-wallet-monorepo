import { faker } from '@faker-js/faker'
import { act, fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { OperationType } from '@safe-global/types-kit'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope'
import { SAVE_CONFIGURATION_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getStoreInstance } from '@/store'
import { usePoliciesCreateConfigurationRequestV1Mutation } from '@/store/api/gateway/spacePolicies'
import { selectNotifications } from '@/store/notificationsSlice'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { Errors, logError } from '@/services/exceptions'
import { SAVE_ATTEMPTS, SAVE_MAX_RETRY_DELAY_MS, useSaveAllowlistConfiguration } from '../useSaveAllowlistConfiguration'

jest.mock('@safe-global/views/components/tx-flow/safe-scope', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/store/api/gateway/spacePolicies', () => ({ usePoliciesCreateConfigurationRequestV1Mutation: jest.fn() }))
jest.mock('@/services/exceptions', () => ({
  ...jest.requireActual('@/services/exceptions'),
  logError: jest.fn(),
}))
jest.mock('../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: jest.fn() }))

const CHAIN_ID = '11155111'
const SPACE_ID = faker.string.numeric(4)
const SAFE = fakerChecksummedAddress()
const SAFE_TX_HASH = faker.string.hexadecimal({ length: 64, casing: 'lower' })
const configurations: PolicyConfiguration[] = [
  {
    target: fakerChecksummedAddress(),
    selector: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
    operation: OperationType.Call,
    policy: fakerChecksummedAddress(),
    data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  },
]
const rejected = (message: string) => ({ status: 422, data: { message } })
const rootNotPending = rejected(
  'The configuration root is not pending on the policy guard: it was never requested, or is already applied, invalidated or expired',
)
const unknownTransaction = rejected('The Safe transaction is unknown for this Safe')
const notSigned = rejected('The Safe transaction is not signed by an owner or proposed by a proposer of one')
const ALL_RETRIES_MS = SAVE_MAX_RETRY_DELAY_MS * SAVE_ATTEMPTS

const unwrap = jest.fn()
const mutate = jest.fn()
const saveErrorsShown = () =>
  selectNotifications(getStoreInstance().getState()).filter(({ message }) => message === SAVE_CONFIGURATION_ERROR)
    .length

describe('useSaveAllowlistConfiguration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    unwrap.mockResolvedValue({})
    mutate.mockReturnValue({ unwrap })
    ;(usePoliciesCreateConfigurationRequestV1Mutation as jest.Mock).mockReturnValue([mutate, { isLoading: false }])
    ;(useSafeScope as jest.Mock).mockReturnValue({ chainId: CHAIN_ID, safeAddress: SAFE })
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(SPACE_ID)
  })

  it('posts the configurations and the safeTxHash for the scoped Safe in the current space', async () => {
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, SAFE_TX_HASH)
    })

    expect(saved).toBe(true)
    expect(mutate).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      createPolicyConfigurationRequestDto: { configurations, safeTxHash: SAFE_TX_HASH },
    })
  })

  const startSave = (result: { current: ReturnType<typeof useSaveAllowlistConfiguration> }) => {
    let saving: Promise<boolean> = Promise.resolve(false)
    act(() => {
      saving = result.current.save(configurations, SAFE_TX_HASH)
    })
    return () => saving
  }

  it('should, when a request is rejected as invalid, not retry it, and show the save error once', async () => {
    unwrap.mockRejectedValue(notSigned)
    const shownBefore = saveErrorsShown()
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    const saving = startSave(result)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ALL_RETRIES_MS)
    })

    await expect(saving()).resolves.toBe(false)
    expect(mutate).toHaveBeenCalledTimes(1)
    expect(logError).toHaveBeenCalledWith(Errors._655, notSigned)
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })

  it.each([
    ['the transaction is not indexed yet', unknownTransaction],
    ['the root is not pending on the guard yet', rootNotPending],
    ['the gateway fails', { status: 503 }],
    ['the network fails', { status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' }],
  ])('should retry until it is stored, when %s', async (_, error) => {
    unwrap.mockRejectedValueOnce(error).mockRejectedValueOnce(error).mockResolvedValue({})
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    const saving = startSave(result)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ALL_RETRIES_MS)
    })

    await expect(saving()).resolves.toBe(true)
    expect(mutate).toHaveBeenCalledTimes(3)
  })

  it('should give up after the last attempt and show the save error once', async () => {
    unwrap.mockRejectedValue(rootNotPending)
    const shownBefore = saveErrorsShown()
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    const saving = startSave(result)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ALL_RETRIES_MS)
    })

    await expect(saving()).resolves.toBe(false)
    expect(mutate).toHaveBeenCalledTimes(SAVE_ATTEMPTS)
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })

  it('resolves false without a space id and posts nothing', async () => {
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(null)
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, SAFE_TX_HASH)
    })

    expect(saved).toBe(false)
    expect(mutate).not.toHaveBeenCalled()
  })
})
