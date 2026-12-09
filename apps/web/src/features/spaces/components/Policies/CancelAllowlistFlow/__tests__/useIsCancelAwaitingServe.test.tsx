import { http, HttpResponse } from 'msw'
import type { SpacePoliciesGetPendingPoliciesV1ApiResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { POLLING_INTERVAL } from '@/config/constants'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { MAX_HOLD_MS } from '../../hooks/useActivatingPolicies'
import {
  buildAllowlistWorkspace,
  delayedGuardRequest,
  signedInState,
  type AllowlistWorkspace,
} from '../../mocks/allowlistWorkspace'
import { useIsCancelAwaitingServe } from '../useIsCancelAwaitingServe'

describe('useIsCancelAwaitingServe', () => {
  let workspace: AllowlistWorkspace
  let listed: SpacePoliciesGetPendingPoliciesV1ApiResponse
  let requests: number

  const servePending = (respond = () => HttpResponse.json(listed)) =>
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/pending`, () => {
        requests += 1
        return respond()
      }),
    )

  const renderGate = (roots: string[], spaceId: string | undefined = workspace.spaceId) =>
    renderHook(
      () => useIsCancelAwaitingServe({ chainId: workspace.safe.chainId, address: workspace.safe.address.value }, roots),
      { initialReduxState: signedInState(), routerProps: { query: spaceId ? { spaceId } : {} } },
    )

  beforeEach(() => {
    workspace = buildAllowlistWorkspace()
    listed = []
    requests = 0
  })

  it('should hold, while CGW still lists the request that the cancel invalidated', async () => {
    const request = delayedGuardRequest(workspace)
    listed = [request]
    servePending()

    const { result } = renderGate([request.root])

    await waitFor(() => expect(result.current).toBe(true))
  })

  it('should release, once a later poll no longer lists the request', async () => {
    const request = delayedGuardRequest(workspace)
    listed = [request]
    servePending()
    const { result } = renderGate([request.root])
    await waitFor(() => expect(result.current).toBe(true))

    listed = []
    act(() => jest.advanceTimersByTime(POLLING_INTERVAL))

    await waitFor(() => expect(result.current).toBe(false))
  })

  it('should not hold, when CGW lists no request with an invalidated root', async () => {
    listed = [delayedGuardRequest(workspace)]
    servePending()

    const { result } = renderGate([delayedGuardRequest(workspace).root])

    await waitFor(() => expect(requests).toBe(1))
    expect(result.current).toBe(false)
  })

  it('should not hold, when the policies fail to load', async () => {
    servePending(() => HttpResponse.json({ message: 'Unavailable' }, { status: 500 }))

    const { result } = renderGate([delayedGuardRequest(workspace).root])

    await waitFor(() => expect(requests).toBeGreaterThan(0))
    expect(result.current).toBe(false)
  })

  it('should not hold or ask CGW, outside a Workspace', () => {
    const request = delayedGuardRequest(workspace)
    listed = [request]
    servePending()

    const { result } = renderGate([request.root], '')

    expect(result.current).toBe(false)
    expect(requests).toBe(0)
  })

  it('should release after the longest hold, even when CGW still lists the request', async () => {
    const request = delayedGuardRequest(workspace)
    listed = [request]
    servePending()
    const { result } = renderGate([request.root])
    await waitFor(() => expect(result.current).toBe(true))

    act(() => jest.advanceTimersByTime(MAX_HOLD_MS))

    expect(result.current).toBe(false)
  })
})
