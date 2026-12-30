import { http, HttpResponse } from 'msw'
import type { TransactionPreview } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { fakerChecksummedAddress, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { createMockSafeTransaction } from '@/tests/transactions'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { createAddOwnerTx } from '@/services/tx/tx-sender/create'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import type Safe from '@safe-global/protocol-kit'
import AddOwnerFlow from '..'

const SAFE_ADDRESS = fakerChecksummedAddress()
const OWNER = fakerChecksummedAddress()
const ANCHOR = checksumAddress('0xa1b2c3d4e5f60718293a4b5c6d7e8f9012345678')
const LOOKALIKE = checksumAddress('0xa1b2ffffffffffffffffffffffffffffffff5678')

const mockChain = chainBuilder()
  .with({ chainId: '11155111', features: [FEATURES.ADDRESS_POISONING_PROTECTION] })
  .build()

vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: [mockChain], loading: false }),
  useChain: () => mockChain,
  useCurrentChain: () => mockChain,
  useHasFeature: (feature: FEATURES) => mockChain.features.includes(feature),
}))

vi.mock('@/features/safe-shield/hooks/useRecipientAnalysis', async () => ({
  ...(await vi.importActual('@/features/safe-shield/hooks/useRecipientAnalysis')),
  useRecipientAnalysis: () => undefined,
}))
vi.mock('@/features/safe-shield/hooks/useCounterpartyAnalysis', async () => ({
  ...(await vi.importActual('@/features/safe-shield/hooks/useCounterpartyAnalysis')),
  useCounterpartyAnalysis: () => ({
    recipient: [undefined, undefined, false],
    contract: [undefined, undefined, false],
    deadlock: [undefined, undefined, false],
  }),
}))
vi.mock('@/features/safe-shield/hooks/useThreatAnalysis', async () => ({
  ...(await vi.importActual('@/features/safe-shield/hooks/useThreatAnalysis')),
  useThreatAnalysis: () => [undefined, undefined, false],
}))

// An untrusted Safe would require risk confirmation on its own, without any poisoning
vi.mock('@/hooks/useIsTrustedSafe', () => ({ default: () => true }))

vi.mock('@/features/myAccounts/public/hooks/useTrustSafe', () => ({
  useTrustSafe: () => ({ trustSafe: vi.fn() }),
}))

vi.mock('@/features/hypernative/public/hooks/useAuthToken', () => ({
  useAuthToken: () => [{ token: undefined }],
}))

vi.mock('@/features/hypernative/public/hooks/useIsHypernativeEligible', () => ({
  useIsHypernativeEligible: () => ({ isHypernativeEligible: false, isHypernativeGuard: false, loading: false }),
}))

vi.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({
  useSafeProAccess: () => ({ hasProFeatures: true, isSafePro: true, isLoading: false, spaceId: null }),
}))

vi.mock('@/services/tx/tx-sender/create', async () => ({
  ...(await vi.importActual('@/services/tx/tx-sender/create')),
  createAddOwnerTx: vi.fn(),
}))

vi.mock('@/services/analytics')

vi.mock('@/hooks/useAddressResolver', () => ({
  useAddressResolver: () => ({ name: undefined, ens: undefined, resolving: false }),
}))

const mockTxPreview = {
  txInfo: {},
  txData: { to: { value: SAFE_ADDRESS }, operation: 0 },
} as unknown as TransactionPreview

const initialReduxState = {
  addressBook: { '11155111': { [ANCHOR]: 'Alice' } },
  safeInfo: {
    data: extendedSafeInfoBuilder()
      .with({
        address: { value: SAFE_ADDRESS },
        chainId: '11155111',
        owners: [{ value: OWNER }],
        threshold: 1,
        deployed: true,
        version: '1.4.1',
      })
      .build(),
    loaded: true,
    loading: false,
  },
}

const getRecipientCard = () =>
  within(screen.getByTestId('pro-checks-section')).getByTestId('recipient-analysis-group-card')

describe('AddOwnerFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setSafeSDK({} as Safe)
    vi.mocked(createAddOwnerTx).mockResolvedValue(createMockSafeTransaction({ to: SAFE_ADDRESS, data: '0x' }))
    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:safeAddress/preview`, () =>
        HttpResponse.json(mockTxPreview),
      ),
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
        HttpResponse.json({ currentNonce: 0, recommendedNonce: 0 }),
      ),
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/balances/:currency`, () =>
        HttpResponse.json({ fiatTotal: '0', items: [] }),
      ),
      http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    )
  })

  afterEach(() => setSafeSDK(undefined))

  it('keeps the address-poisoning warning and risk confirmation on the review step', async () => {
    const { user } = renderWithUserEvent(<AddOwnerFlow address={LOOKALIKE} />, { initialReduxState })

    await waitFor(() => expect(getRecipientCard()).toHaveTextContent('Potential address poisoning'))

    await user.click(screen.getByTestId('add-owner-next-btn'))

    await screen.findByTestId('continue-sign-btn', {}, { timeout: 3000 })
    await waitFor(() => expect(screen.queryByTestId('add-owner-next-btn')).not.toBeInTheDocument())

    expect(createAddOwnerTx).toHaveBeenCalledWith(mockChain, true, { ownerAddress: LOOKALIKE, threshold: 1 })
    expect(getRecipientCard()).toHaveTextContent('Potential address poisoning')
    expect(screen.getByTestId('risk-confirmation-checkbox')).toBeInTheDocument()
  })
})
