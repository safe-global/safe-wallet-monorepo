import type { ReactElement, ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { QueuedItemPage } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import { addressExBuilder, safeInfoBuilder } from '@/tests/builders/safe'
import { executionInfoBuilder, safeTxSummaryBuilder, txInfoBuilder } from '@/tests/builders/safeTx'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, render, renderHook, screen, waitFor } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import { ReplaceTxFlow } from '@/components/tx-flow/flows/ReplaceTxFlow'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { useOpenRejectTransaction, type RejectableTransaction } from '../useOpenRejectTransaction'

const setTxFlow = jest.fn()

const wrapper = ({ children }: { children: ReactNode }) => (
  <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
    {children}
  </TxModalContext.Provider>
)

const safe = () => ({
  chainId: faker.string.numeric({ length: 3, allowLeadingZeros: false }),
  address: fakerChecksummedAddress(),
})

const queuedTransaction = (): Required<RejectableTransaction> => ({
  nonce: faker.number.int({ min: 0, max: 500 }),
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  proposer: fakerChecksummedAddress(),
})

const queueWithRejectionAt = (nonce: number): QueuedItemPage => ({
  results: [
    {
      type: 'TRANSACTION',
      conflictType: 'None',
      transaction: safeTxSummaryBuilder()
        .with({
          txInfo: txInfoBuilder().with({ isCancellation: true }).build(),
          executionInfo: executionInfoBuilder().with({ nonce }).build(),
        })
        .build(),
    },
  ],
})

const serveQueueOf = ({ chainId, address }: ReturnType<typeof safe>, queue: QueuedItemPage) =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress`, () =>
      HttpResponse.json(
        safeInfoBuilder()
          .with({ chainId, address: { value: address }, implementation: addressExBuilder().build() })
          .build(),
      ),
    ),
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/nonces`, () =>
      HttpResponse.json({ currentNonce: 0, recommendedNonce: 0 }),
    ),
    http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/transactions/queued`, ({ params }) =>
      HttpResponse.json(params.chainId === chainId && params.safeAddress === address ? queue : { results: [] }),
    ),
  )

type OpenedFlow = ReactElement<{ initial: unknown; children: ReactElement }>

describe('useOpenRejectTransaction', () => {
  beforeEach(() => setTxFlow.mockClear())

  it('should offer nothing to open, when there is no transaction to reject', () => {
    const { result } = renderHook(() => useOpenRejectTransaction(safe(), undefined), { wrapper })

    expect(result.current).toBeUndefined()
    expect(setTxFlow).not.toHaveBeenCalled()
  })

  it('should open the reject flow for the transaction, scoped to the Safe that queued it', () => {
    const policySafe = safe()
    const transaction = queuedTransaction()
    const { result } = renderHook(() => useOpenRejectTransaction(policySafe, transaction), { wrapper })

    result.current?.()

    const [scope] = setTxFlow.mock.calls[0] as [OpenedFlow]
    expect(scope.type).toBe(SafeScopeProvider)
    expect(scope.props.initial).toEqual({ chainId: policySafe.chainId, safeAddress: policySafe.address })
    expect(scope.props.children.type).toBe(ReplaceTxFlow)
    expect(scope.props.children.props).toEqual({
      txNonce: transaction.nonce,
      safeTxHash: transaction.safeTxHash,
      proposer: transaction.proposer,
    })
  })

  it('should render the reject flow with the queue of the Safe that queued the transaction', async () => {
    const policySafe = safe()
    const transaction = queuedTransaction()
    serveQueueOf(policySafe, queueWithRejectionAt(transaction.nonce))
    const { result } = renderHook(() => useOpenRejectTransaction(policySafe, transaction), { wrapper })
    result.current?.()

    render(setTxFlow.mock.calls[0][0])

    const rejectOnChain = await screen.findByRole('button', { name: /Reject transaction/ })
    await waitFor(() => expect(rejectOnChain).toBeDisabled())
  })

  it('should open the reject flow of a transaction at nonce 0', () => {
    const transaction = { ...queuedTransaction(), nonce: 0 }
    const { result } = renderHook(() => useOpenRejectTransaction(safe(), transaction), { wrapper })

    result.current?.()

    const [scope] = setTxFlow.mock.calls[0] as [OpenedFlow]
    expect(scope.props.children.props).toMatchObject({ txNonce: 0 })
  })

  it('should open the flow without the discard warning on close', () => {
    const { result } = renderHook(() => useOpenRejectTransaction(safe(), queuedTransaction()), { wrapper })

    result.current?.()

    expect(setTxFlow).toHaveBeenCalledWith(expect.anything(), undefined, false)
  })
})
