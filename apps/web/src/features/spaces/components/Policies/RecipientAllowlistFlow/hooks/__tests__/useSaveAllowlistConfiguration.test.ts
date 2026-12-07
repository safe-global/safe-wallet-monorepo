import { faker } from '@faker-js/faker'
import { act, fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { OperationType } from '@safe-global/types-kit'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope'
import { SAVE_CONFIGURATION_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getStoreInstance } from '@/store'
import { usePoliciesCreateConfigurationRequestV1Mutation } from '@/store/api/gateway/spacePolicies'
import { selectNotifications } from '@/store/notificationsSlice'
import { useCurrentSpaceId } from '../../../../../public/hooks/useCurrentSpaceId'
import { Errors, logError } from '@/services/exceptions'
import {
  EXECUTED_SAVE_ATTEMPTS,
  EXECUTED_SAVE_RETRY_DELAY_MS,
  useSaveAllowlistConfiguration,
} from '../useSaveAllowlistConfiguration'

jest.mock('@safe-global/views/components/tx-flow/safe-scope', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/store/api/gateway/spacePolicies', () => ({ usePoliciesCreateConfigurationRequestV1Mutation: jest.fn() }))
jest.mock('@/services/exceptions', () => ({
  ...jest.requireActual('@/services/exceptions'),
  logError: jest.fn(),
}))
jest.mock('../../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: jest.fn() }))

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
const rootNotOpen = { status: 422, data: { message: 'The configuration root is not open on-chain' } }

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
      saved = await result.current.save(configurations, { safeTxHash: SAFE_TX_HASH, isExecuted: false })
    })

    expect(saved).toBe(true)
    expect(mutate).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      createPolicyConfigurationRequestDto: { configurations, safeTxHash: SAFE_TX_HASH },
    })
  })

  it('should, when a queued request is rejected, show the save error once and resolve false', async () => {
    unwrap.mockRejectedValue(rootNotOpen)
    const shownBefore = saveErrorsShown()
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, { safeTxHash: SAFE_TX_HASH, isExecuted: false })
    })

    expect(saved).toBe(false)
    expect(mutate).toHaveBeenCalledTimes(1)
    expect(logError).toHaveBeenCalledWith(Errors._655, rootNotOpen)
    expect(selectNotifications(getStoreInstance().getState())).toEqual(
      expect.arrayContaining([expect.objectContaining({ variant: 'error', message: SAVE_CONFIGURATION_ERROR })]),
    )
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })

  it('should, for an executed request, retry a 422 until the policy indexer sees it', async () => {
    unwrap.mockRejectedValueOnce(rootNotOpen).mockRejectedValueOnce(rootNotOpen).mockResolvedValue({})
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saving: Promise<boolean> = Promise.resolve(false)
    act(() => {
      saving = result.current.save(configurations, { safeTxHash: SAFE_TX_HASH, isExecuted: true })
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(EXECUTED_SAVE_RETRY_DELAY_MS * 2)
    })

    await expect(saving).resolves.toBe(true)
    expect(mutate).toHaveBeenCalledTimes(3)
  })

  it('should, for an executed request, give up after the last attempt and show the save error once', async () => {
    unwrap.mockRejectedValue(rootNotOpen)
    const shownBefore = saveErrorsShown()
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saving: Promise<boolean> = Promise.resolve(true)
    act(() => {
      saving = result.current.save(configurations, { safeTxHash: SAFE_TX_HASH, isExecuted: true })
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(EXECUTED_SAVE_RETRY_DELAY_MS * EXECUTED_SAVE_ATTEMPTS)
    })

    await expect(saving).resolves.toBe(false)
    expect(mutate).toHaveBeenCalledTimes(EXECUTED_SAVE_ATTEMPTS)
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })

  it('should, for an executed request, not retry an error other than a 422', async () => {
    unwrap.mockRejectedValue({ status: 503 })
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, { safeTxHash: SAFE_TX_HASH, isExecuted: true })
    })

    expect(saved).toBe(false)
    expect(mutate).toHaveBeenCalledTimes(1)
  })

  it('resolves false without a space id and posts nothing', async () => {
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(null)
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, { safeTxHash: SAFE_TX_HASH, isExecuted: false })
    })

    expect(saved).toBe(false)
    expect(mutate).not.toHaveBeenCalled()
  })
})
