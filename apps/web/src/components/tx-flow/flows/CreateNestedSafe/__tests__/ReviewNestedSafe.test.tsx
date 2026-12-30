import { faker } from '@faker-js/faker'
import { act, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { mockCurrentChain, mockSafeInfo } from '@/tests/mocks/hooks'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { ReviewNestedSafe } from '../ReviewNestedSafe'

const mockOwnedSafes = { currentData: { safes: [] } }
const mockBalances = { balances: { items: [] } }
const mockProvider = {}

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/useChains')
vi.mock('@/hooks/useBalances', () => ({ default: () => mockBalances }))
vi.mock('@/hooks/wallets/web3ReadOnly', () => ({ useWeb3ReadOnly: () => mockProvider }))
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/owners', () => ({
  useOwnersGetSafesByOwnerV1Query: () => mockOwnedSafes,
}))
vi.mock('@/features/multichain/public/utils/utils', async () => ({
  ...(await vi.importActual('@/features/multichain/public/utils/utils')),
  predictAddressBasedOnReplayData: () => Promise.resolve(faker.finance.ethereumAddress()),
}))
vi.mock('@/components/tx/ReviewTransactionV2', () => ({ default: () => null }))

const buildContext = () => safeTxContextBuilder().build()

describe('ReviewNestedSafe', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSafeInfo()
    mockCurrentChain()
  })

  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the nested Safe deployment once the Safe SDK is ready when the review opens before it', async () => {
    const deployment = safeTxBuilder().build()
    const context = buildContext()

    await act(async () => {
      render(
        <SafeTxContext.Provider value={context}>
          <ReviewNestedSafe params={{ name: faker.word.noun(), assets: [] }} onSubmit={vi.fn()} />
        </SafeTxContext.Provider>,
      )
    })
    act(() => setSafeSDK(safeSDKCreating(deployment)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(deployment))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
