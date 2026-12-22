import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { useStoredConfigurationRequest } from '../useStoredConfigurationRequest'

const SPACE_ID = faker.string.uuid()
const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const newRoot = (): string => faker.string.hexadecimal({ length: 64, casing: 'lower' })
const SIGNED_IN = Date.now() + 60_000
const SIGNED_OUT = null

const configurations: PolicyConfiguration[] = [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: 0,
    policy: fakerChecksummedAddress(),
    data: '0x',
  },
]

const respondFor = (root: string, status: number, body?: object) => {
  const requests = { count: 0 }
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/chains/${CHAIN_ID}/safes/${SAFE}/policies/requests/${root}`, () => {
      requests.count += 1
      return HttpResponse.json(body ?? null, { status })
    }),
  )
  return requests
}

const renderRequest = ({
  root,
  query = { spaceId: SPACE_ID },
  sessionExpiresAt = SIGNED_IN,
}: {
  root: string | undefined
  query?: Record<string, string>
  sessionExpiresAt?: number | null
}) =>
  renderHook(() => useStoredConfigurationRequest({ chainId: CHAIN_ID, safeAddress: SAFE }, root), {
    routerProps: { query },
    initialReduxState: {
      auth: {
        sessionExpiresAt,
        landingSpaceHint: null,
        isStoreHydrated: true,
        cfSafeSynced: false,
        isOidcLoginPending: false,
        isSessionCheckPending: false,
      },
    },
  })

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))

describe('useStoredConfigurationRequest', () => {
  it('returns the configurations CGW stores behind the root for a signed-in member of the Workspace in the URL', async () => {
    const root = newRoot()
    respondFor(root, 200, { root, configurations })

    const { result } = renderRequest({ root })

    await waitFor(() => expect(result.current.configurations).toEqual(configurations))
    expect(result.current.isLoading).toBe(false)
  })

  it('reports loading until CGW answers', () => {
    const root = newRoot()
    respondFor(root, 200, { root, configurations })

    const { result } = renderRequest({ root })

    expect(result.current).toEqual({ configurations: undefined, isLoading: true })
  })

  it('returns no configurations when CGW stores none for the root', async () => {
    const root = newRoot()
    respondFor(root, 404, { message: 'Not found' })

    const { result } = renderRequest({ root })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.configurations).toBeUndefined()
  })

  it('returns no configurations when CGW refuses a caller who is not a member', async () => {
    const root = newRoot()
    respondFor(root, 403, { message: 'Forbidden' })

    const { result } = renderRequest({ root })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.configurations).toBeUndefined()
  })

  it('asks CGW nothing when the transaction requests no root', async () => {
    const root = newRoot()
    const requests = respondFor(root, 200, { root, configurations })

    const { result } = renderRequest({ root: undefined })
    await settle()

    expect(requests.count).toBe(0)
    expect(result.current).toEqual({ configurations: undefined, isLoading: false })
  })

  it('asks CGW nothing when the URL names no Workspace', async () => {
    const root = newRoot()
    const requests = respondFor(root, 200, { root, configurations })

    const { result } = renderRequest({ root, query: {} })
    await settle()

    expect(requests.count).toBe(0)
    expect(result.current).toEqual({ configurations: undefined, isLoading: false })
  })

  it('asks CGW nothing when the user is signed out', async () => {
    const root = newRoot()
    const requests = respondFor(root, 200, { root, configurations })

    const { result } = renderRequest({ root, sessionExpiresAt: SIGNED_OUT })
    await settle()

    expect(requests.count).toBe(0)
    expect(result.current).toEqual({ configurations: undefined, isLoading: false })
  })
})
