import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { act, renderHook } from '@/tests/test-utils'
import { Errors, logError } from '@/services/exceptions'
import { getStoreInstance } from '@/store'
import { DISCARD_ERROR } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { mockActiveAllowlist } from '../../../../../public/utils/allowlistPolicies'
import { useDiscardAllowlistRequest } from '../useDiscardAllowlistRequest'

jest.mock('@/services/exceptions', () => ({
  ...jest.requireActual('@/services/exceptions'),
  logError: jest.fn(),
}))

const SPACE_ID = faker.string.uuid()
const DAY = 86_400

const expiredSetup = (root: string) => {
  const nowSeconds = Math.floor(Date.now() / 1_000)
  return {
    ...mockActiveAllowlist(),
    scheduledChange: { operation: 'create', appliesAt: nowSeconds - 8 * DAY, expiresAt: nowSeconds - DAY, root },
  } as const
}

const answerDelete = (status: number) => {
  const deletedRoots: string[] = []
  server.use(
    http.delete<{ root: string }>(
      `${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests/:root`,
      ({ params }) => {
        deletedRoots.push(params.root)
        return new HttpResponse(null, { status })
      },
    ),
  )
  return deletedRoots
}

const renderDiscard = (root: string) =>
  renderHook(() => useDiscardAllowlistRequest(expiredSetup(root)), {
    routerProps: { query: { spaceId: SPACE_ID } },
  })

describe('useDiscardAllowlistRequest', () => {
  it('should, when the discard succeeds and the refetch still serves its root, offer no discard', async () => {
    const root = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const deletedRoots = answerDelete(204)
    const { result } = renderDiscard(root)

    await act(async () => {
      await result.current?.()
    })

    expect(deletedRoots).toEqual([root])
    expect(result.current).toBeUndefined()
  })

  it('should, when the discard fails, offer the discard again', async () => {
    const root = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const deletedRoots = answerDelete(500)
    const { result } = renderDiscard(root)

    await act(async () => {
      await result.current?.()
    })

    expect(deletedRoots).toEqual([root])
    expect(result.current).toEqual(expect.any(Function))
  })

  it('should, when the discard fails, log the error', async () => {
    answerDelete(500)
    const { result } = renderDiscard(faker.string.hexadecimal({ length: 64, casing: 'lower' }))

    await act(async () => {
      await result.current?.()
    })

    expect(logError).toHaveBeenCalledWith(Errors._661, expect.anything())
  })

  it('should, when the discard fails, show the discard error', async () => {
    answerDelete(500)
    const { result } = renderDiscard(faker.string.hexadecimal({ length: 64, casing: 'lower' }))

    await act(async () => {
      await result.current?.()
    })

    expect(getStoreInstance().getState().notifications).toEqual([
      expect.objectContaining({ variant: 'error', message: DISCARD_ERROR }),
    ])
  })

  it('should, when the policy has no stored change request, offer no discard', () => {
    const { result } = renderHook(
      () => useDiscardAllowlistRequest({ ...mockActiveAllowlist(), scheduledChange: undefined }),
      { routerProps: { query: { spaceId: SPACE_ID } } },
    )

    expect(result.current).toBeUndefined()
  })
})
