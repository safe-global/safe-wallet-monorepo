import type { Mock } from 'vitest'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { OperationType } from '@safe-global/types-kit'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SAVE_CONFIGURATION_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getStoreInstance } from '@/store'
import { selectNotifications } from '@/store/notificationsSlice'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { Errors, logError } from '@/services/exceptions'
import { SAVE_ATTEMPTS, SAVE_MAX_RETRY_DELAY_MS, useSaveAllowlistConfiguration } from '../useSaveAllowlistConfiguration'

vi.mock('@safe-global/views/components/tx-flow/safe-scope/context', async () => ({
  ...(await vi.importActual('@safe-global/views/components/tx-flow/safe-scope/context')),
  useSafeScope: vi.fn(),
}))
vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  logError: vi.fn(),
}))
vi.mock('../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: vi.fn() }))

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
const REQUESTS_URL = `${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests`
type Answer = () => Response
const rejected =
  (code: string, message: string): Answer =>
  () =>
    HttpResponse.json({ statusCode: 422, message, code }, { status: 422 })
const rootNotPending = rejected(
  'ROOT_NOT_PENDING',
  'The configuration root is not pending on the policy guard: it was never requested, or is already applied, invalidated or expired',
)
const unknownTransaction = rejected('TRANSACTION_UNKNOWN', 'The Safe transaction is unknown for this Safe')
const notSigned = rejected(
  'NOT_SIGNED',
  'The Safe transaction is not signed by an owner or proposed by a proposer of one',
)
const unavailable: Answer = () => HttpResponse.json({ message: 'Service unavailable' }, { status: 503 })
const rateLimited: Answer = () => HttpResponse.json({ message: 'Too many requests' }, { status: 429 })
const networkDown: Answer = () => HttpResponse.error()
const stored: Answer = () => HttpResponse.json({ root: faker.string.hexadecimal({ length: 64 }) }, { status: 201 })
const ALL_RETRIES_MS = SAVE_MAX_RETRY_DELAY_MS * SAVE_ATTEMPTS

/** Answers each POST with the next answer, repeating the last one. */
const answerWith = (...answers: Answer[]) => {
  const posted: Array<{ params: Record<string, unknown>; body: unknown }> = []
  server.use(
    http.post(REQUESTS_URL, async ({ request, params }) => {
      posted.push({ params, body: await request.json() })
      return answers[Math.min(posted.length, answers.length) - 1]()
    }),
  )
  return posted
}

const saveErrorsShown = () =>
  selectNotifications(getStoreInstance().getState()).filter(({ message }) => message === SAVE_CONFIGURATION_ERROR)
    .length

describe('useSaveAllowlistConfiguration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useSafeScope as Mock).mockReturnValue({ chainId: CHAIN_ID, safeAddress: SAFE })
    ;(useCurrentSpaceId as Mock).mockReturnValue(SPACE_ID)
  })

  it('posts the configurations and the safeTxHash for the scoped Safe in the current space', async () => {
    const posted = answerWith(stored)
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, SAFE_TX_HASH)
    })

    expect(saved).toBe(true)
    expect(posted).toEqual([
      {
        params: { spaceId: SPACE_ID, chainId: CHAIN_ID, safeAddress: SAFE },
        body: { configurations, safeTxHash: SAFE_TX_HASH },
      },
    ])
  })

  const startSave = (result: { current: ReturnType<typeof useSaveAllowlistConfiguration> }) => {
    let saving: Promise<boolean> = Promise.resolve(false)
    act(() => {
      saving = result.current.save(configurations, SAFE_TX_HASH)
    })
    return () => saving
  }

  it('should, when a request is rejected as invalid, not retry it, and show the save error once', async () => {
    const posted = answerWith(notSigned)
    const shownBefore = saveErrorsShown()
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    const saving = startSave(result)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS)
    })

    await expect(saving()).resolves.toBe(false)
    expect(posted).toHaveLength(1)
    expect(logError).toHaveBeenCalledWith(Errors._655, expect.objectContaining({ status: 422 }))
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })

  it.each([
    ['the transaction is not indexed yet', unknownTransaction],
    ['the root is not pending on the guard yet', rootNotPending],
    ['the gateway fails', unavailable],
    ['the gateway is rate limiting', rateLimited],
    ['the network fails', networkDown],
  ])('should retry until it is stored, when %s', async (_, answer) => {
    const posted = answerWith(answer, answer, stored)
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    const saving = startSave(result)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS)
    })

    await expect(saving()).resolves.toBe(true)
    expect(posted).toHaveLength(3)
  })

  it('should give up after the last attempt and show the save error once', async () => {
    const posted = answerWith(rootNotPending)
    const shownBefore = saveErrorsShown()
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    const saving = startSave(result)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALL_RETRIES_MS)
    })

    await expect(saving()).resolves.toBe(false)
    expect(posted).toHaveLength(SAVE_ATTEMPTS)
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })

  it('resolves false without a space id and posts nothing', async () => {
    ;(useCurrentSpaceId as Mock).mockReturnValue(null)
    const posted = answerWith(stored)
    const { result } = renderHook(() => useSaveAllowlistConfiguration())

    let saved: boolean | undefined
    await act(async () => {
      saved = await result.current.save(configurations, SAFE_TX_HASH)
    })

    expect(saved).toBe(false)
    expect(posted).toHaveLength(0)
  })

  it('should log and show the save error when asked to fail', () => {
    const error = new Error(faker.lorem.sentence())
    const { result } = renderHook(() => useSaveAllowlistConfiguration())
    const shownBefore = saveErrorsShown()

    act(() => result.current.fail(error))

    expect(logError).toHaveBeenCalledWith(Errors._655, error)
    expect(saveErrorsShown() - shownBefore).toBe(1)
  })
})
