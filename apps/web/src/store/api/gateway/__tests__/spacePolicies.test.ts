import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import type { ActivePolicyDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  usePoliciesCreateConfigurationRequestV1Mutation,
  useSpacePoliciesGetActivePoliciesV1Query,
  useSpacePoliciesGetConfigurationRequestsV1Query,
  useSpacePoliciesGetPendingPoliciesV1Query,
  type ConfigurationRequestDto,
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

describe('spacePoliciesGetConfigurationRequestsV1', () => {
  it('should, when asked for some Safes of a space, request their configuration requests', async () => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const requests: ConfigurationRequestDto[] = [
      {
        safe: { chainId: '11155111', address: fakerChecksummedAddress() },
        safeTxHash,
        kind: 'request',
        guard: fakerChecksummedAddress(),
        isGuardEnabled: true,
        root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
        configurations: [],
        status: 'queued',
        requestedAt: null,
        readyAt: null,
        expiresAt: null,
        createdAt: 1_800_000_000,
        transactions: {
          request: {
            safeTxHash,
            transactionHash: null,
            nonce: 4,
            confirmations: 1,
            confirmationsRequired: 2,
            isExecuted: false,
            canRunNow: true,
            executedAt: null,
          },
          apply: [],
          cancel: [],
        },
      },
    ]
    let url: URL | undefined
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/requests`, ({ request }) => {
        url = new URL(request.url)
        return HttpResponse.json(requests)
      }),
    )
    const safe = `11155111:${fakerChecksummedAddress()}`

    const { result } = renderHook(() =>
      useSpacePoliciesGetConfigurationRequestsV1Query({ spaceId: SPACE_ID, safes: [safe] }),
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(url?.pathname).toBe(`/v1/spaces/${SPACE_ID}/policies/requests`)
    expect(url?.searchParams.get('safes')).toBe(safe)
    expect(result.current.data).toEqual(requests)
  })
})

describe('policiesCreateConfigurationRequestV1', () => {
  it('should, once a request is stored, refetch the pending policies and the requests but not the active policies', async () => {
    let pendingReads = 0
    let requestReads = 0
    let activeReads = 0
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/:spaceId/policies/requests`, () => {
        requestReads++
        return HttpResponse.json([])
      }),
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
      requests: useSpacePoliciesGetConfigurationRequestsV1Query({ spaceId: SPACE_ID }),
      active: useSpacePoliciesGetActivePoliciesV1Query({ spaceId: SPACE_ID, types: ['allow'] }),
      create: usePoliciesCreateConfigurationRequestV1Mutation(),
    }))
    await waitFor(() =>
      expect(
        result.current.pending.isSuccess && result.current.requests.isSuccess && result.current.active.isSuccess,
      ).toBe(true),
    )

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
    await waitFor(() => expect(requestReads).toBe(2))
    expect(activeReads).toBe(1)
  })
})
