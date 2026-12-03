import type { ReactNode } from 'react'
import { Interface } from 'ethers'
import type Safe from '@safe-global/protocol-kit'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'
import { act, render, screen, waitFor } from '@/tests/test-utils'
import { collectibleBuilder } from '@/tests/builders/collectibles'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import type { Collectible } from '@safe-global/store/gateway/AUTO_GENERATED/collectibles'
import type { NftTransferParams } from '..'
import ReviewNftBatch from '../ReviewNftBatch'

const SAFE_ADDRESS = '0x1111111111111111111111111111111111111111'
const RECIPIENT = '0x2222222222222222222222222222222222222222'

jest.mock('@/hooks/useSafeAddress', () => ({ __esModule: true, default: () => SAFE_ADDRESS }))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const erc721 = new Interface(['function safeTransferFrom(address from, address to, uint256 tokenId)'])

const decode = (call: MetaTransactionData) => {
  const [from, to, tokenId] = erc721.decodeFunctionData('safeTransferFrom', call.data)
  return { contract: call.to, from, to, tokenId: tokenId.toString() }
}

const sdkCreation = (sdk: Safe) => jest.mocked(sdk.createTransaction).mock.calls[0][0]

const readySafeSDK = (safeTx: SafeTransaction) => {
  const sdk = safeSDKCreating(safeTx)
  act(() => setSafeSDK(sdk))
  return sdk
}

const renderReview = (tokens: Collectible[]) => {
  const context = { setSafeTx: jest.fn(), setSafeTxError: jest.fn() } as unknown as SafeTxContextParams
  const txFlow: TxFlowContextType<NftTransferParams> = {
    ...initialContext,
    data: { recipient: RECIPIENT, tokens },
  }
  render(
    <SafeTxContext.Provider value={context}>
      <TxFlowContext.Provider value={txFlow as TxFlowContextType}>
        <ReviewNftBatch onSubmit={jest.fn()} />
      </TxFlowContext.Provider>
    </SafeTxContext.Provider>,
  )
  return context
}

describe('ReviewNftBatch', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('sends a single NFT as a direct safeTransferFrom without a MultiSend', async () => {
    const builtTx = safeTxBuilder().build()
    const sdk = readySafeSDK(builtTx)
    const nft = collectibleBuilder().with({ id: '7' }).build()

    const { setSafeTx } = renderReview([nft])

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(sdkCreation(sdk).onlyCalls).toBeUndefined()
    expect(sdkCreation(sdk).transactions.map(decode)).toEqual([
      { contract: nft.address, from: SAFE_ADDRESS, to: RECIPIENT, tokenId: '7' },
    ])
  })

  it('batches several NFTs into one MultiSend with a transfer for each', async () => {
    const builtTx = safeTxBuilder().build()
    const sdk = readySafeSDK(builtTx)
    const nfts = [collectibleBuilder().with({ id: '1' }).build(), collectibleBuilder().with({ id: '2' }).build()]

    const { setSafeTx } = renderReview(nfts)

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(sdkCreation(sdk).onlyCalls).toBe(true)
    expect(sdkCreation(sdk).transactions.map(decode)).toEqual([
      { contract: nfts[0].address, from: SAFE_ADDRESS, to: RECIPIENT, tokenId: '1' },
      { contract: nfts[1].address, from: SAFE_ADDRESS, to: RECIPIENT, tokenId: '2' },
    ])
  })

  it('shows the recipient and each NFT', () => {
    const nfts = [
      collectibleBuilder().with({ id: '1', tokenName: 'CatFactory', name: 'Tom' }).build(),
      collectibleBuilder().with({ id: '2', tokenName: 'CatFactory', name: 'Felix' }).build(),
    ]

    renderReview(nfts)

    expect(screen.getByText(RECIPIENT)).toBeInTheDocument()
    expect(screen.getByText('NFTs')).toBeInTheDocument()
    expect(screen.getByText('CatFactory #1')).toBeInTheDocument()
    expect(screen.getByText('Token ID: 2 - Felix')).toBeInTheDocument()
  })

  it('builds the NFT transfer once the Safe SDK is ready when the review opens before it', async () => {
    const transfer = safeTxBuilder().build()
    const nft = collectibleBuilder().build()

    const context = renderReview([nft])
    act(() => setSafeSDK(safeSDKCreating(transfer)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(transfer))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
