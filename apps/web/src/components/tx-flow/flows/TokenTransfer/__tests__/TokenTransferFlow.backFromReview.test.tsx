import { useContext } from 'react'
import { AbiCoder, parseEther } from 'ethers'
import { http, HttpResponse } from 'msw'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type Safe from '@safe-global/protocol-kit'
import { act, fakerChecksummedAddress, fireEvent, renderWithUserEvent, screen, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { balanceBuilder, nativeTokenBuilder } from '@/tests/builders/balances'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import * as trustedTokenBalances from '@/hooks/loadables/useTrustedTokenBalances'
import * as sharedTxHooks from '@/components/tx/shared/hooks'
import * as txSender from '@/services/tx/tx-sender/create'
import TokenTransferFlow from '..'

jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: function ReviewedValue() {
    const { safeTx } = useContext(SafeTxContext)
    return <output data-testid="reviewed-value">{safeTx?.data.value}</output>
  },
}))
jest.mock('@/features/ledger/public/components/LedgerHashComparison', () => ({ __esModule: true, default: () => null }))

describe('TokenTransferFlow back from the review', () => {
  // The review builds only once an SDK is ready; the build itself is mocked
  beforeEach(() => setSafeSDK({} as Safe))

  afterEach(() => {
    // Before the mocks are restored: dropping the SDK re-renders the flow, which must still see the mocked hooks
    act(() => setSafeSDK(undefined))
    jest.restoreAllMocks()
  })

  it('should, when the user goes back from the review and changes the amount, review a transaction with the new amount', async () => {
    const eth = balanceBuilder()
      .with({
        balance: parseEther('10').toString(),
        tokenInfo: nativeTokenBuilder().with({ address: ZERO_ADDRESS }).build(),
      })
      .build()
    server.use(
      http.get(
        `${GATEWAY_URL}/v1/chains/:chainId/security/:safeAddress/recipient/:recipient`,
        () => new HttpResponse(null, { status: 404 }),
      ),
      http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
        HttpResponse.json({ currentNonce: 0, recommendedNonce: 0 }),
      ),
      http.post('https://ethereum.publicnode.com/', async ({ request }) => {
        const { id } = (await request.json()) as { id: number }
        return HttpResponse.json({ jsonrpc: '2.0', id, result: AbiCoder.defaultAbiCoder().encode(['bool'], [false]) })
      }),
    )
    jest
      .spyOn(trustedTokenBalances, 'useTrustedTokenBalances')
      .mockReturnValue([{ fiatTotal: '0', items: [eth] }, undefined, false])
    jest.spyOn(sharedTxHooks, 'useRecommendedNonce').mockReturnValue(undefined)
    jest.spyOn(sharedTxHooks, 'useSafeTxGas').mockReturnValue(undefined)
    jest.spyOn(txSender, 'createMultiSendCallOnlyTx').mockImplementation(async ([transfer]) =>
      safeTxBuilder()
        .with({
          data: safeTxDataBuilder()
            .with({
              ...transfer,
              operation: 0,
              safeTxGas: '0',
              baseGas: '0',
              gasPrice: '0',
              gasToken: ZERO_ADDRESS,
              refundReceiver: ZERO_ADDRESS,
            })
            .build(),
        })
        .build(),
    )
    const { user } = renderWithUserEvent(
      <TokenTransferFlow
        recipients={[{ recipient: fakerChecksummedAddress(), tokenAddress: ZERO_ADDRESS, amount: '1' }]}
      />,
      {
        initialReduxState: {
          safeInfo: { data: extendedSafeInfoBuilder().with({ deployed: true }).build(), loading: false, loaded: true },
        },
      },
    )
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByTestId('reviewed-value')).toHaveTextContent(parseEther('1').toString()))

    await user.click(screen.getByRole('button', { name: 'Back' }))
    fireEvent.input(screen.getByLabelText('Amount'), { target: { value: '2' } })
    await user.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() => expect(screen.getByTestId('reviewed-value')).toHaveTextContent(parseEther('2').toString()))
  })
})
