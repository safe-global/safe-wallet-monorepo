import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { act, renderHook } from '@/tests/test-utils'
import { Errors, logError } from '@/services/exceptions'
import { mockActiveAllowlist } from '../../../../../public/utils/allowlistPolicies'
import { useDiscardAllowlistRequest } from '../useDiscardAllowlistRequest'

jest.mock('@/services/exceptions', () => ({
  ...jest.requireActual('@/services/exceptions'),
  logError: jest.fn(),
}))

const SPACE_ID = faker.string.uuid()
const DAY = 86_400

const expiredEdit = (root: string) => {
  const nowSeconds = Math.floor(Date.now() / 1_000)
  return {
    ...mockActiveAllowlist(),
    scheduledChange: { operation: 'update', appliesAt: nowSeconds - 8 * DAY, expiresAt: nowSeconds - DAY, root },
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
  renderHook(() => useDiscardAllowlistRequest(expiredEdit(root)), {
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

    expect(logError).toHaveBeenCalledWith(Errors._660, expect.anything())
  })
})
