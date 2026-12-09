import { faker } from '@faker-js/faker'
import { act, fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { OperationType } from '@safe-global/types-kit'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SAVE_CONFIGURATION_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getStoreInstance } from '@/store'
import { usePoliciesCreateConfigurationRequestV1Mutation } from '@/store/api/gateway/spacePolicies'
import { selectNotifications } from '@/store/notificationsSlice'
import { useCurrentSpaceId } from '../../../../../public/hooks/useCurrentSpaceId'
import { Errors, logError } from '@/services/exceptions'
import { useSaveAllowlistConfiguration } from '../useSaveAllowlistConfiguration'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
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
const ROOT = faker.string.hexadecimal({ length: 64, casing: 'lower' })
const configurations: PolicyConfiguration[] = [
  {
    target: fakerChecksummedAddress(),
    selector: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
    operation: OperationType.Call,
    policy: fakerChecksummedAddress(),
    data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  },
]

const unwrap = jest.fn()
const mutate = jest.fn()

describe('useSaveAllowlistConfiguration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    unwrap.mockResolvedValue({})
    mutate.mockReturnValue({ unwrap })
    ;(usePoliciesCreateConfigurationRequestV1Mutation as jest.Mock).mockReturnValue([mutate, { isLoading: false }])
    ;(useSafeScope as jest.Mock).mockReturnValue({ chainId: CHAIN_ID, safeAddress: SAFE })
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(SPACE_ID)
  })

  it('posts root and configurations for the scoped Safe in the current space', async () => {
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save({ configurations, root: ROOT })
    })

    expect(saved).toBe(true)
    expect(mutate).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      chainId: CHAIN_ID,
      safeAddress: SAFE,
      createPolicyConfigurationRequestDto: { root: ROOT, configurations },
    })
  })

  it('should, when the request fails, show the save error and resolve false', async () => {
    unwrap.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save({ configurations, root: ROOT })
    })

    expect(saved).toBe(false)
    expect(logError).toHaveBeenCalledWith(Errors._655, expect.any(Error))
    expect(selectNotifications(getStoreInstance().getState())).toEqual([
      expect.objectContaining({ variant: 'error', message: SAVE_CONFIGURATION_ERROR }),
    ])
  })

  it('resolves false without a space id and posts nothing', async () => {
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(null)
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save({ configurations, root: ROOT })
    })

    expect(saved).toBe(false)
    expect(mutate).not.toHaveBeenCalled()
  })

  it('reports isSaving from the mutation', () => {
    ;(usePoliciesCreateConfigurationRequestV1Mutation as jest.Mock).mockReturnValue([mutate, { isLoading: true }])
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    expect(result.current.isSaving).toBe(true)
  })
})
