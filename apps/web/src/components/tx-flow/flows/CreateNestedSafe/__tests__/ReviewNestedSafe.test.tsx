import { faker } from '@faker-js/faker'
import { act, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { mockCurrentChain, mockSafeInfo } from '@/tests/mocks/hooks'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { ReviewNestedSafe } from '../ReviewNestedSafe'

const mockOwnedSafes = { currentData: { safes: [] } }
const mockBalances = { balances: { items: [] } }
const mockProvider = {}

jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/useChains')
jest.mock('@/hooks/useBalances', () => ({ __esModule: true, default: () => mockBalances }))
jest.mock('@/hooks/wallets/web3ReadOnly', () => ({ useWeb3ReadOnly: () => mockProvider }))
jest.mock('@safe-global/store/gateway/AUTO_GENERATED/owners', () => ({
  useOwnersGetSafesByOwnerV1Query: () => mockOwnedSafes,
}))
jest.mock('@/features/multichain/public/utils/utils', () => ({
  ...jest.requireActual('@/features/multichain/public/utils/utils'),
  predictAddressBasedOnReplayData: () => Promise.resolve(faker.finance.ethereumAddress()),
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({ __esModule: true, default: () => null }))

const buildContext = () => ({ setSafeTx: jest.fn(), setSafeTxError: jest.fn() }) as unknown as SafeTxContextParams

describe('ReviewNestedSafe', () => {
  beforeEach(() => {
    jest.clearAllMocks()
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
          <ReviewNestedSafe params={{ name: faker.word.noun(), assets: [] }} onSubmit={jest.fn()} />
        </SafeTxContext.Provider>,
      )
    })
    act(() => setSafeSDK(safeSDKCreating(deployment)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(deployment))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
