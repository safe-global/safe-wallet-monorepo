import { faker } from '@faker-js/faker'
import { delay, http, HttpResponse } from 'msw'
import type { Transaction, TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import { createRequestConfigurationTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { getStoreInstance } from '@/store'
import { server } from '@/tests/server'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { multisigTransactionBuilder, queuedTransactionItem } from '@/tests/builders/queuedTransaction'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { MAX_QUEUE_PAGES, queuedGuardTransactionsApi } from '../../store/queuedGuardTransactionsApi'
import { useQueuedGuardTransactions } from '../useQueuedGuardTransactions'

jest.mock('@/services/exceptions', () => ({
  ...jest.requireActual('@/services/exceptions'),
  logError: jest.fn(),
}))

const QUEUE_URL = `${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/transactions/queued`
const DETAILS_URL = `${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`
const SEPOLIA = '11155111'

const hash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

describe('useQueuedGuardTransactions', () => {
  const guardAddress = fakerChecksummedAddress()
  let safe: { chainId: string; address: string }
  let readIds: string[]

  const queuedRequest = (): { transaction: Transaction; safeTxHash: string; details: TransactionDetails } => {
    const safeTxHash = hash()
    const transaction = multisigTransactionBuilder()
      .with({
        txInfo: {
          type: 'Custom',
          to: { value: guardAddress },
          dataSize: '68',
          value: '0',
          isCancellation: false,
          methodName: null,
        },
      })
      .build()
    const details = transactionDetailsBuilder()
      .with({
        txData: transactionDataBuilder()
          .with({
            to: { value: guardAddress },
            hexData: createRequestConfigurationTx(guardAddress, hash()).data,
            operation: 0,
          })
          .build(),
        detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ safeTxHash }).build(),
      })
      .build()
    return { transaction, safeTxHash, details }
  }

  type Queued = ReturnType<typeof queuedRequest>

  const serveQueue = (...queued: Queued[]) =>
    server.use(
      http.get(QUEUE_URL, () =>
        HttpResponse.json({ results: queued.map(({ transaction }) => queuedTransactionItem(transaction)) }),
      ),
    )

  const serveDetails = (...readable: Queued[]) =>
    server.use(
      http.get(DETAILS_URL, ({ params }) => {
        readIds.push(String(params.id))
        const found = readable.find(({ transaction }) => transaction.id === params.id)
        return found ? HttpResponse.json(found.details) : HttpResponse.json(null, { status: 500 })
      }),
    )

  const readAgain = () =>
    act(async () => {
      await getStoreInstance().dispatch(
        queuedGuardTransactionsApi.endpoints.getQueuedGuardTransactions.initiate(
          { chainId: safe.chainId, safeAddress: safe.address, guardAddress },
          { forceRefetch: true, subscribe: false },
        ),
      )
    })

  const renderQueue = () => renderHook(() => useQueuedGuardTransactions(safe, guardAddress))

  const expectKnown = (result: ReturnType<typeof renderQueue>['result'], ...queued: Queued[]) =>
    waitFor(() =>
      expect(result.current).toEqual({
        transactions: queued.map(({ safeTxHash }) => expect.objectContaining({ safeTxHash })),
      }),
    )

  beforeEach(() => {
    safe = { chainId: SEPOLIA, address: fakerChecksummedAddress() }
    readIds = []
  })

  it('should, when another transaction of the guard is queued, keep what it knows and read only the new one', async () => {
    const first = queuedRequest()
    const second = queuedRequest()
    serveQueue(first)
    serveDetails(first, second)
    const seen: unknown[] = []
    const { result } = renderHook(() => {
      const queue = useQueuedGuardTransactions(safe, guardAddress)
      seen.push(queue.unknown)
      return queue
    })
    await expectKnown(result, first)
    const rendersUntilKnown = seen.length

    serveQueue(first, second)
    await readAgain()

    await expectKnown(result, first, second)
    expect(readIds).toEqual([first.transaction.id, second.transaction.id])
    expect(seen.slice(rendersUntilKnown).filter(Boolean)).toEqual([])
  })

  it('should, when a transaction leaves the queue, drop it', async () => {
    const first = queuedRequest()
    const second = queuedRequest()
    serveQueue(first, second)
    serveDetails(first, second)
    const { result } = renderQueue()
    await expectKnown(result, first, second)

    serveQueue(second)
    await readAgain()

    await expectKnown(result, second)
  })

  it('should, when the queue has a second page, read that too', async () => {
    const first = queuedRequest()
    const second = queuedRequest()
    server.use(
      http.get(QUEUE_URL, ({ request }) => {
        const url = new URL(request.url)
        const isSecondPage = url.searchParams.get('cursor') === 'limit=50&offset=50'
        url.searchParams.set('cursor', 'limit=50&offset=50')
        return HttpResponse.json({
          results: [queuedTransactionItem((isSecondPage ? second : first).transaction)],
          next: isSecondPage ? null : url.toString(),
        })
      }),
    )
    serveDetails(first, second)

    const { result } = renderQueue()

    await expectKnown(result, first, second)
  })

  it('should, when the queue has more pages than it reads, answer that it does not know them all', async () => {
    let pages = 0
    server.use(
      http.get(QUEUE_URL, ({ request }) => {
        pages++
        return HttpResponse.json({ results: [], next: request.url })
      }),
    )

    const { result } = renderQueue()

    await waitFor(() => expect(result.current.unknown).toBe('failed'))
    expect(pages).toBe(MAX_QUEUE_PAGES)
  })

  it('should, when a transaction could not be read, answer that it failed until a retry reads it', async () => {
    const first = queuedRequest()
    const second = queuedRequest()
    serveQueue(first, second)
    serveDetails(first)
    const { result } = renderQueue()
    await waitFor(() => expect(result.current.unknown).toBe('failed'))
    expect(result.current.transactions).toEqual([expect.objectContaining({ safeTxHash: first.safeTxHash })])

    let answerRetry = () => {}
    const retryAnswered = new Promise<void>((resolve) => {
      answerRetry = resolve
    })
    server.use(
      http.get(DETAILS_URL, async () => {
        await retryAnswered
        return HttpResponse.json(second.details)
      }),
    )
    act(() => {
      result.current.retry?.()
    })

    await waitFor(() => expect(result.current.unknown).toBe('loading'))
    answerRetry()
    await expectKnown(result, first, second)
  })

  it('should, when a later read of the queue fails, keep what it knows and answer that it failed', async () => {
    const first = queuedRequest()
    serveQueue(first)
    serveDetails(first)
    const { result } = renderQueue()
    await expectKnown(result, first)

    server.use(http.get(QUEUE_URL, () => HttpResponse.json(null, { status: 500 })))
    await readAgain()

    await waitFor(() => expect(result.current.unknown).toBe('failed'))
    expect(result.current.transactions).toEqual([expect.objectContaining({ safeTxHash: first.safeTxHash })])
  })

  it('should, when it is asked again after nobody did, not answer from an earlier read', async () => {
    const first = queuedRequest()
    serveQueue(first)
    serveDetails(first)
    const { result, unmount } = renderQueue()
    await expectKnown(result, first)
    unmount()
    await new Promise((resolve) => setTimeout(resolve))

    server.use(http.get(QUEUE_URL, () => delay('infinite')))
    const { result: reopened } = renderQueue()

    expect(reopened.current).toEqual(expect.objectContaining({ transactions: [], unknown: 'loading' }))
  })
})
