import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import type { ActivePolicyDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  usePoliciesCreateConfigurationRequestV1Mutation,
  useSpacePoliciesGetActivePoliciesV1Query,
  useSpacePoliciesGetPendingPoliciesV1Query,
} from '../spacePolicies'

const SPACE_ID = '11111111-1111-1111-1111-111111111111'

const proposerPolicy = (): ActivePolicyDto => ({
  type: 'proposer',
  enforcement: { via: 'offchain', source: 'delegates' },
  enabled: true,
  safe: { chainId: '1', address: '0x8675B754342754A30A2AeF474D114d8460bca19b' },
  data: { proposers: [] },
})

describe('spacePoliciesGetActivePoliciesV1', () => {
  it('should, when asked for a space, request its active policies of the given types', async () => {
    let requestedTypes: string | null = null
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, ({ request }) => {
        requestedTypes = new URL(request.url).searchParams.get('types')
        return HttpResponse.json([proposerPolicy()])
      }),
    )

    const { result } = renderHook(() =>
      useSpacePoliciesGetActivePoliciesV1Query({ spaceId: SPACE_ID, types: ['spending-limit', 'proposer'] }),
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(requestedTypes).toBe('spending-limit,proposer')
    expect(result.current.data).toEqual([proposerPolicy()])
  })

  it('should, when the gateway cannot answer, report an error rather than an empty list', async () => {
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, () =>
        HttpResponse.json({ message: 'The policy api is unavailable' }, { status: 503 }),
      ),
    )

    const { result } = renderHook(() =>
      useSpacePoliciesGetActivePoliciesV1Query({ spaceId: SPACE_ID, types: ['proposer'] }),
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.data).toBeUndefined()
  })
})

describe('policiesCreateConfigurationRequestV1', () => {
  it('should, once a request is stored, refetch the pending policies but not the active ones', async () => {
    let pendingReads = 0
    let activeReads = 0
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/pending`, () => {
        pendingReads++
        return HttpResponse.json([])
      }),
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/active`, () => {
        activeReads++
        return HttpResponse.json([])
      }),
      http.post(`${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests`, () =>
        HttpResponse.json({}, { status: 201 }),
      ),
    )

    const { result } = renderHook(() => ({
      pending: useSpacePoliciesGetPendingPoliciesV1Query({ spaceId: SPACE_ID, types: ['allow'] }),
      active: useSpacePoliciesGetActivePoliciesV1Query({ spaceId: SPACE_ID, types: ['allow'] }),
      create: usePoliciesCreateConfigurationRequestV1Mutation(),
    }))
    await waitFor(() => expect(result.current.pending.isSuccess && result.current.active.isSuccess).toBe(true))

    await act(() =>
      result.current.create[0]({
        spaceId: SPACE_ID,
        chainId: '11155111',
        safeAddress: fakerChecksummedAddress(),
        createPolicyConfigurationRequestDto: {
          configurations: [],
          safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
        },
      }).unwrap(),
    )

    await waitFor(() => expect(pendingReads).toBe(2))
    expect(activeReads).toBe(1)
  })

  it('should, when a request is stored while two refetches of the pending policies overlap, fetch the pending policies again', async () => {
    let pendingReads = 0
    let answerRunningRead = (): void => undefined
    const runningRead = new Promise<void>((resolve) => {
      answerRunningRead = resolve
    })
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/pending`, async () => {
        pendingReads++
        if (pendingReads === 2) {
          await runningRead
        }
        return HttpResponse.json([])
      }),
      http.post(`${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests`, () =>
        HttpResponse.json({}, { status: 201 }),
      ),
    )
    const { result } = renderHook(() => ({
      pending: useSpacePoliciesGetPendingPoliciesV1Query({ spaceId: SPACE_ID, types: ['allow'] }),
      create: usePoliciesCreateConfigurationRequestV1Mutation(),
    }))
    await waitFor(() => expect(result.current.pending.isSuccess).toBe(true))

    act(() => {
      result.current.pending.refetch()
      result.current.pending.refetch()
    })
    await waitFor(() => expect(pendingReads).toBe(2))
    await act(() =>
      result.current.create[0]({
        spaceId: SPACE_ID,
        chainId: '11155111',
        safeAddress: fakerChecksummedAddress(),
        createPolicyConfigurationRequestDto: {
          configurations: [],
          safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
        },
      }).unwrap(),
    )
    answerRunningRead()

    await waitFor(() => expect(pendingReads).toBe(3))
  })
})
