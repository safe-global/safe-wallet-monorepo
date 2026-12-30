import type * as SafesModule from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import type { ImperativeRouter } from 'expo-router'
import { store } from '@/src/store'
import { composeSafeTxDraft } from '@/src/features/WalletConnect/Wallet/services/composeSafeTxDraft'
import { draftEditorsE2eState } from '../draftEditorsE2eState'
import { setupSendFlow, setupApprovalDraft } from '../draftEditorsSetup'
import { mockedActiveAccount } from '../mockData'
import { onboardAndNavigate } from '../setupHelpers'

// Stub the network (chains re-fetch) and navigation pieces of the base setup.
vi.mock('../setupHelpers', async () => ({
  ...(await vi.importActual('../setupHelpers')),
  resetReduxForE2E: vi.fn(),
  onboardAndNavigate: vi.fn(),
}))

vi.mock('@/src/store/chains', async () => ({
  ...(await vi.importActual('@/src/store/chains')),
  selectChainById: vi.fn(() => ({ chainId: '11155111' })),
}))

vi.mock('@/src/hooks/coreSDK/safeCoreSDK', async () => ({
  ...(await vi.importActual('@/src/hooks/coreSDK/safeCoreSDK')),
  getSafeSDK: vi.fn(() => ({})),
}))

vi.mock('@/src/features/WalletConnect/Wallet/services/composeSafeTxDraft', () => ({
  composeSafeTxDraft: vi.fn().mockResolvedValue('0xdrafthash'),
}))

const mockSafeState = { owners: [{ value: '0x1' }], threshold: 1, version: '1.4.1' }
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/safes', async () => {
  const actual = await vi.importActual<typeof SafesModule>('@safe-global/store/gateway/AUTO_GENERATED/safes')
  return {
    ...actual,
    cgwApi: {
      ...actual.cgwApi,
      endpoints: {
        ...actual.cgwApi.endpoints,
        safesGetSafeV1: {
          ...actual.cgwApi.endpoints.safesGetSafeV1,
          initiate: () => () => ({ unwrap: async () => mockSafeState }),
        },
      },
    },
  }
})

const makeRouter = () => ({ replace: vi.fn(), push: vi.fn() }) as unknown as ImperativeRouter

describe('draftEditorsSetup', () => {
  beforeEach(() => {
    draftEditorsE2eState.reset()
    vi.mocked(composeSafeTxDraft).mockResolvedValue('0xdrafthash')
  })

  it('setupSendFlow seeds an owner signer as active signer', () => {
    const router = makeRouter()
    setupSendFlow(store.dispatch, router)

    const state = store.getState()
    const owner = '0x3336745b7EA628F5134Bd9d08aa68b4979fA3472'
    expect(state.signers[owner]).toBeDefined()
    expect(state.activeSigner[mockedActiveAccount.address]?.value).toBe(owner)
    expect(onboardAndNavigate).toHaveBeenCalledWith(store.dispatch, router)
  })

  it('setupApprovalDraft composes an approve multiSend draft and opens the confirm screen', async () => {
    const router = makeRouter()
    await setupApprovalDraft(store.dispatch, router)

    expect(composeSafeTxDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        chainId: mockedActiveAccount.chainId,
        safeAddress: mockedActiveAccount.address,
        safe: mockSafeState,
        calls: [
          expect.objectContaining({ data: expect.stringMatching(/^0x095ea7b3/) }),
          expect.objectContaining({ data: '0x' }),
        ],
      }),
    )
    expect(router.push).toHaveBeenCalledWith({ pathname: '/confirm-transaction', params: { txId: '0xdrafthash' } })
    expect(draftEditorsE2eState.get().setupStatus).toBe('ready')
  })

  it('setupApprovalDraft reports failure when composing rejects', async () => {
    vi.mocked(composeSafeTxDraft).mockRejectedValueOnce(new Error('compose failed'))

    await expect(setupApprovalDraft(store.dispatch, makeRouter())).rejects.toThrow('compose failed')
    expect(draftEditorsE2eState.get().setupStatus).toBe('failed')
  })
})
