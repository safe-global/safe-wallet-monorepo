import type { Mock } from 'vitest'
import { act } from '@testing-library/react-native'
import { faker } from '@faker-js/faker'
import { renderHookWithStore, createTestStore } from '@/src/tests/test-utils'
import { useTxRequestActions } from '../useTxRequestActions'
import { composeSafeTxDraft } from '../../services/composeSafeTxDraft'
import { rejectPending, walletKitSliceName, type PendingSessionRequest } from '../../store/walletKitSlice'

const mockPush = vi.fn()
vi.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))

vi.mock('@/src/hooks/coreSDK/safeCoreSDK', () => ({ useSafeSDK: () => ({}) }))

vi.mock('@/src/store/chains', () => ({ selectChainById: () => ({ chainId: '1' }) }))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/safes', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/safes')),
  useSafesGetSafeV1Query: () => ({ data: { version: '1.3.0', owners: [], threshold: 1 } }),
}))

vi.mock('../../services/composeSafeTxDraft', () => ({ composeSafeTxDraft: vi.fn() }))
const mockCompose = composeSafeTxDraft as Mock

const SAFE_ADDRESS = '0x1111111111111111111111111111111111111111'
const SAFE_TX_HASH = '0xhash'

const pending: PendingSessionRequest = {
  kind: 'request',
  id: 9,
  topic: 'topic',
  chainId: 'eip155:1',
  method: 'eth_sendTransaction',
  params: [{ to: '0xabc', value: '0x0', data: '0x' }],
}

const seededStore = () =>
  createTestStore({
    activeSafe: { address: SAFE_ADDRESS, chainId: '1' },
    [walletKitSliceName]: { sessions: {}, pending: [pending], outstandingRequests: {} },
  } as never)

beforeEach(() => vi.clearAllMocks())

describe('useTxRequestActions', () => {
  it('reports ready once Safe, chain and SDK are resolved', () => {
    const { result } = renderHookWithStore(() => useTxRequestActions(pending), seededStore())
    expect(result.current.ready).toBe(true)
  })

  it('reject dispatches rejectPending for the current request (listener owns the response)', () => {
    const store = seededStore()
    const dispatchSpy = vi.spyOn(store, 'dispatch')
    const { result } = renderHookWithStore(() => useTxRequestActions(pending), store)
    act(() => {
      result.current.reject()
    })
    expect(dispatchSpy).toHaveBeenCalledWith(rejectPending(pending))
  })

  it('review composes a draft, stashes the outstanding request, and navigates to the confirm flow', async () => {
    mockCompose.mockResolvedValue(SAFE_TX_HASH)
    const store = seededStore()
    const { result } = renderHookWithStore(() => useTxRequestActions(pending), store)
    await act(async () => {
      await result.current.review()
    })
    expect(mockCompose).toHaveBeenCalledTimes(1)
    expect(store.getState()[walletKitSliceName].outstandingRequests[SAFE_TX_HASH]).toMatchObject({
      topic: 'topic',
      id: 9,
      method: 'eth_sendTransaction',
    })
    expect(store.getState()[walletKitSliceName].pending).toHaveLength(0)
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/confirm-transaction', params: { txId: SAFE_TX_HASH } })
  })

  it('review toasts and stays on the sheet when the preview fails', async () => {
    mockCompose.mockRejectedValue(new Error('preview failed'))
    const store = seededStore()
    const { result } = renderHookWithStore(() => useTxRequestActions(pending), store)
    await act(async () => {
      await result.current.review()
    })
    expect(store.getState().toast.queue).toContainEqual(
      expect.objectContaining({ message: 'Failed to build transaction', variant: 'error' }),
    )
    expect(mockPush).not.toHaveBeenCalled()
    // No outstanding request, pending retained → user can retry or reject.
    expect(store.getState()[walletKitSliceName].outstandingRequests).toEqual({})
    expect(store.getState()[walletKitSliceName].pending).toHaveLength(1)
  })

  describe('declared dApp', () => {
    const dappName = faker.company.name()
    const dappUrl = faker.internet.url({ appendSlash: false })

    const reviewWithVerify = async (validation: 'VALID' | 'INVALID' | 'UNKNOWN') => {
      mockCompose.mockResolvedValue(SAFE_TX_HASH)
      const verifiedPending: PendingSessionRequest = {
        ...pending,
        verifyContext: { verified: { origin: dappUrl, validation, verifyUrl: faker.internet.url() } },
      }
      const store = createTestStore({
        activeSafe: { address: SAFE_ADDRESS, chainId: '1' },
        [walletKitSliceName]: {
          sessions: { topic: { peer: { metadata: { name: dappName } } } },
          pending: [verifiedPending],
          outstandingRequests: {},
        },
      } as never)
      const { result } = renderHookWithStore(() => useTxRequestActions(verifiedPending), store)

      await act(async () => {
        await result.current.review()
      })
    }

    it('review declares the dApp with its session name and Verify-attested origin', async () => {
      await reviewWithVerify('VALID')

      expect(mockCompose).toHaveBeenCalledWith(
        expect.objectContaining({ declared: { channel: 'WALLET_CONNECT', appName: dappName, appUrl: dappUrl } }),
      )
    })

    it.each(['INVALID', 'UNKNOWN'] as const)(
      'review declares only the dApp name when Verify returns %s',
      async (validation) => {
        await reviewWithVerify(validation)

        expect(mockCompose).toHaveBeenCalledWith(
          expect.objectContaining({ declared: { channel: 'WALLET_CONNECT', appName: dappName } }),
        )
      },
    )
  })
})
