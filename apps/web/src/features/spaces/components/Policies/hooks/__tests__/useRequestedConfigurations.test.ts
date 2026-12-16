import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { GATEWAY_URL } from '@/config/gateway'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createApplyConfigurationTx,
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { useRequestedConfigurations } from '../useRequestedConfigurations'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')

const SPACE_ID = faker.string.uuid()
const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''

const newConfigurations = (): PolicyConfiguration[] => [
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

const renderForCalls = (calls: MetaTransactionData[]) =>
  renderHook(() => useRequestedConfigurations(calls), {
    routerProps: { query: { spaceId: SPACE_ID } },
    initialReduxState: {
      auth: {
        sessionExpiresAt: Date.now() + 60_000,
        landingSpaceHint: null,
        isStoreHydrated: true,
        cfSafeSynced: false,
        isOidcLoginPending: false,
        isSessionCheckPending: false,
      },
    },
  })

describe('useRequestedConfigurations', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo({ address: { value: SAFE } })
  })

  it('returns the stored configurations of the one root that the calls request', async () => {
    const configurations = newConfigurations()
    const root = getConfigurationRoot(configurations)
    respondFor(root, 200, { root, configurations })

    const { result } = renderForCalls([createRequestConfigurationTx(GUARD, root)])

    await waitFor(() => expect(result.current.configurations).toEqual(configurations))
    expect(result.current.isUnavailable).toBe(false)
  })

  it('reports the configurations as unavailable when CGW stores none for the requested root', async () => {
    const root = getConfigurationRoot(newConfigurations())
    respondFor(root, 404, { message: 'Not found' })

    const { result } = renderForCalls([createRequestConfigurationTx(GUARD, root)])

    await waitFor(() => expect(result.current.isUnavailable).toBe(true))
    expect(result.current.configurations).toBeUndefined()
  })

  it('reports the configurations as unavailable, and asks CGW nothing, when the calls request two roots', async () => {
    const configurations = newConfigurations()
    const root = getConfigurationRoot(configurations)
    const requests = respondFor(root, 200, { root, configurations })
    const otherRoot = getConfigurationRoot(newConfigurations())

    const { result } = renderForCalls([
      createRequestConfigurationTx(GUARD, root),
      createRequestConfigurationTx(GUARD, otherRoot),
    ])

    expect(result.current).toEqual({ configurations: undefined, isLoading: false, isUnavailable: true })
    expect(requests.count).toBe(0)
  })

  it('reports nothing as unavailable when the calls request no root', () => {
    const { result } = renderForCalls([createApplyConfigurationTx(GUARD, newConfigurations())])

    expect(result.current).toEqual({ configurations: undefined, isLoading: false, isUnavailable: false })
  })
})
