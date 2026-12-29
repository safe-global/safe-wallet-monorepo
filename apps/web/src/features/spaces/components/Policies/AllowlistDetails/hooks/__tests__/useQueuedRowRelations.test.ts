import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { useSafesGetNoncesV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { renderHook, waitFor } from '@/tests/test-utils'
import {
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockPendingAllowlist,
  withChangeRoot,
} from '../../../../../public/utils/allowlistPolicies'
import { useQueuedRowRelations } from '../useQueuedRowRelations'

const APPLY_NONCE = 43
const CANCEL_NONCE = 44

const queuedApply = (signatures: { confirmationsSubmitted: number; confirmationsRequired: number }) =>
  withChangeRoot(mockPendingAllowlist({ operation: 'update', step: 'apply', nonce: APPLY_NONCE, ...signatures }))

const FULLY_SIGNED = { confirmationsSubmitted: 2, confirmationsRequired: 2 }
const SHORT_OF_SIGNATURES = { confirmationsSubmitted: 1, confirmationsRequired: 2 }

const serveSafeNonce = (currentNonce: number) =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
      HttpResponse.json({ currentNonce, recommendedNonce: currentNonce + 1 }),
    ),
  )

const renderRelations = (policy: PendingAllowlistPolicy, policies: Policy[]) =>
  renderHook(() => ({
    related: useQueuedRowRelations(policy, policies),
    nonces: useSafesGetNoncesV1Query({ chainId: policy.safe.chainId, safeAddress: policy.safe.address }),
  }))

describe('useQueuedRowRelations', () => {
  it('should give the row of a queued apply the cancel that is queued for its change', () => {
    const apply = queuedApply(SHORT_OF_SIGNATURES)
    const cancel = mockAllowlistCancel(apply)

    const { result } = renderRelations(apply, [apply, cancel])

    expect(result.current.related).toEqual({ cancel })
  })

  it('should give the row of a queued apply no cancel, when only the cancel of another change is listed', () => {
    const apply = queuedApply(SHORT_OF_SIGNATURES)
    const otherCancel = mockAllowlistCancel(mockAllowlistChangePending())

    const { result } = renderRelations(apply, [apply, otherCancel])

    expect(result.current.related.cancel).toBeUndefined()
  })

  it('should give the row of a cancel the change it stops, with no apply to check while that change is not queued', () => {
    const change = withChangeRoot(mockAllowlistChangePending())
    const cancel = mockAllowlistCancel(change)

    const { result } = renderRelations(cancel, [change, cancel])

    expect(result.current.related).toEqual({ cancelledChange: change })
  })

  it('should give the row of a cancel no change, when the row of its change has left the table', () => {
    const cancel = mockAllowlistCancel(queuedApply(FULLY_SIGNED))

    const { result } = renderRelations(cancel, [cancel])

    expect(result.current.related).toEqual({})
  })

  it('should, when the Safe has reached the nonce of the fully signed apply, say no lower nonce goes before the apply', async () => {
    const apply = queuedApply(FULLY_SIGNED)
    const cancel = mockAllowlistCancel(apply, { nonce: CANCEL_NONCE })
    serveSafeNonce(APPLY_NONCE)

    const { result } = renderRelations(cancel, [apply, cancel])

    await waitFor(() => expect(result.current.nonces.isSuccess).toBe(true))
    expect(result.current.related).toEqual({ cancelledChange: apply, isApplyBehindLowerNonce: false })
  })

  it('should, when the Safe has not reached the nonce of the fully signed apply, say lower nonces go before it', async () => {
    const apply = queuedApply(FULLY_SIGNED)
    const cancel = mockAllowlistCancel(apply, { nonce: CANCEL_NONCE })
    serveSafeNonce(APPLY_NONCE - faker.number.int({ min: 1, max: 5 }))

    const { result } = renderRelations(cancel, [apply, cancel])

    await waitFor(() => expect(result.current.related.isApplyBehindLowerNonce).toBe(true))
  })

  it('should, while the nonce of the Safe loads for the fully signed apply, say the check is still loading', () => {
    const apply = queuedApply(FULLY_SIGNED)
    const cancel = mockAllowlistCancel(apply, { nonce: CANCEL_NONCE })
    serveSafeNonce(APPLY_NONCE)

    const { result } = renderRelations(cancel, [apply, cancel])

    expect(result.current.related.isApplyBehindLowerNonce).toBe('loading')
  })

  it('should, when the nonce of the Safe fails to load for the fully signed apply, say the check failed', async () => {
    const apply = queuedApply(FULLY_SIGNED)
    const cancel = mockAllowlistCancel(apply, { nonce: CANCEL_NONCE })
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
        HttpResponse.json(null, { status: 500 }),
      ),
    )

    const { result } = renderRelations(cancel, [apply, cancel])

    await waitFor(() => expect(result.current.related.isApplyBehindLowerNonce).toBe('failed'))
  })

  it('should, while the apply still waits for signatures, not say lower nonces go before it', async () => {
    const apply = queuedApply(SHORT_OF_SIGNATURES)
    const cancel = mockAllowlistCancel(apply, { nonce: CANCEL_NONCE })
    serveSafeNonce(APPLY_NONCE - faker.number.int({ min: 1, max: 5 }))

    const { result } = renderRelations(cancel, [apply, cancel])

    await waitFor(() => expect(result.current.nonces.isSuccess).toBe(true))
    expect(result.current.related.isApplyBehindLowerNonce).toBe(false)
  })
})
