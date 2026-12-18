import type { QueuedItemPage, TransactionItemPage } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { TX_HISTORY_SAFE, transactionFixtures } from '@safe-global/test/msw/fixtures'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { AppRoutes } from '@/config/routes'
import * as useChains from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import useTxHistory from '@/hooks/useTxHistory'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { server } from '@/tests/server'
import { act, fakerChecksummedAddress, fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { isTransactionListItem } from '@/utils/transaction-guards'
import { initialState as settingsInitialState } from '@/store/settingsSlice'
import PaginatedTxns from '.'

jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))

// Two short, disjoint slices of the recorded page keep the render well inside the test timeout
const { history: recordedHistory } = transactionFixtures
const history: TransactionItemPage = { ...recordedHistory, results: recordedHistory.results.slice(0, 8) }
const lastPage: TransactionItemPage = { ...recordedHistory, next: null, results: recordedHistory.results.slice(-6) }
const countTransactions = (page: TransactionItemPage) => page.results.filter(isTransactionListItem).length

const historySafe = extendedSafeInfoBuilder()
  .with({
    address: { value: TX_HISTORY_SAFE.address },
    chainId: TX_HISTORY_SAFE.chainId,
    version: TX_HISTORY_SAFE.version,
  })
  .build()

const sepolia = chainBuilder()
  .with({
    chainId: TX_HISTORY_SAFE.chainId,
    nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18, logoUri: '' },
  })
  .build()

// jsdom has no IntersectionObserver; this one shows the infinite scroll sentinel only when a test asks
const sentinelObservers: SentinelObserver[] = []
class SentinelObserver {
  constructor(readonly callback: IntersectionObserverCallback) {
    sentinelObservers.push(this)
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

const scrollToTheEnd = () =>
  act(() => {
    const observer = sentinelObservers.at(-1)
    observer?.callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      observer as unknown as IntersectionObserver,
    )
  })

const renderHistory = () =>
  render(<PaginatedTxns useTxns={useTxHistory} />, {
    routerProps: {
      pathname: AppRoutes.transactions.history,
      query: { safe: `${TX_HISTORY_SAFE.shortName}:${TX_HISTORY_SAFE.address}` },
    },
    initialReduxState: {
      safeInfo: { data: historySafe, loading: false, loaded: true },
      txHistory: { data: history, loading: false, loaded: true },
    },
  })

describe('PaginatedTxns with the recorded staging history', () => {
  beforeEach(() => {
    sentinelObservers.length = 0
    Object.defineProperty(window, 'IntersectionObserver', { configurable: true, value: SentinelObserver })
    jest.spyOn(useChains, 'useCurrentChain').mockReturnValue(sepolia)
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/transactions/history`, () =>
        HttpResponse.json(lastPage),
      ),
    )
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('shows a row for every transaction of a history page', async () => {
    renderHistory()

    expect(await screen.findAllByTestId('transaction-item')).toHaveLength(countTransactions(history))
  })

  it('keeps every row when the next page joins the list', async () => {
    renderHistory()
    await screen.findAllByTestId('transaction-item')

    scrollToTheEnd()

    const joinedRows = countTransactions(history) + countTransactions(lastPage)
    await waitFor(() => expect(screen.getAllByTestId('transaction-item')).toHaveLength(joinedRows))
  })
})

const OUTGOING_TRANSFERS_URL = `${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/outgoing-transfers`
const SECOND_PAGE_CURSOR = 'limit=20&offset=20'
const secondPageUrl = `${GATEWAY_URL}/v1/chains/${TX_HISTORY_SAFE.chainId}/safes/${TX_HISTORY_SAFE.address}/outgoing-transfers?cursor=${encodeURIComponent(SECOND_PAGE_CURSOR)}`
const transfers = recordedHistory.results.filter(isTransactionListItem)

const serveTransfers = (firstPage: TransactionItemPage['results'], secondPage: TransactionItemPage['results']) =>
  server.use(
    http.get(OUTGOING_TRANSFERS_URL, ({ request }) => {
      const isSecondPage = new URL(request.url).searchParams.get('cursor') === SECOND_PAGE_CURSOR
      return HttpResponse.json(
        isSecondPage ? { next: null, results: secondPage } : { next: secondPageUrl, results: firstPage },
      )
    }),
  )

const renderTransfersOnly = () =>
  render(<PaginatedTxns useTxns={useTxHistory} />, {
    routerProps: {
      pathname: AppRoutes.transactions.history,
      query: {
        safe: `${TX_HISTORY_SAFE.shortName}:${TX_HISTORY_SAFE.address}`,
        type: 'Outgoing',
        transfers: 'true',
      },
    },
    initialReduxState: {
      safeInfo: { data: historySafe, loading: false, loaded: true },
    },
  })

const transfersTo = (recipient: string) => ({
  safe: `${TX_HISTORY_SAFE.shortName}:${TX_HISTORY_SAFE.address}`,
  type: 'Outgoing',
  transfers: 'true',
  to: recipient,
})

const serveTransfersByRecipient = (transfersByRecipient: Record<string, TransactionItemPage['results']>) =>
  server.use(
    http.get(OUTGOING_TRANSFERS_URL, ({ request }) => {
      const recipient = new URL(request.url).searchParams.get('to') ?? ''
      return HttpResponse.json({ next: null, results: transfersByRecipient[recipient] ?? [] })
    }),
  )

const renderTransfersTo = (recipient: string, onPagesChange?: (pages: QueuedItemPage[]) => void) => {
  const routerProps = { pathname: AppRoutes.transactions.history, query: transfersTo(recipient) }
  const { rerender } = render(<PaginatedTxns useTxns={useTxHistory} onPagesChange={onPagesChange} />, {
    routerProps,
    initialReduxState: {
      safeInfo: { data: historySafe, loading: false, loaded: true },
    },
  })

  return (nextRecipient: string) => {
    routerProps.query = transfersTo(nextRecipient)
    rerender(<PaginatedTxns useTxns={useTxHistory} onPagesChange={onPagesChange} />)
  }
}

const turnOnOutgoingTransfersFilter = () =>
  jest
    .spyOn(useChains, 'useHasFeature')
    .mockImplementation((feature) => (feature === FEATURES.OUTGOING_TRANSFERS_FILTER ? true : undefined))

describe('PaginatedTxns with the transfers only filter', () => {
  beforeEach(() => {
    turnOnOutgoingTransfersFilter()
    sentinelObservers.length = 0
    Object.defineProperty(window, 'IntersectionObserver', { configurable: true, value: SentinelObserver })
    jest.spyOn(useChains, 'useCurrentChain').mockReturnValue(sepolia)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('counts the transfers of every loaded page once the last page is in', async () => {
    serveTransfers(transfers.slice(0, 2), transfers.slice(2, 5))
    renderTransfersOnly()
    await screen.findByText('> 2 outgoing payments found')

    scrollToTheEnd()

    expect(await screen.findByText('5 outgoing payments found')).toBeInTheDocument()
  })

  it('shows no count while an empty page still has a next page', async () => {
    serveTransfers([], transfers.slice(0, 3))
    renderTransfersOnly()

    await waitFor(() => expect(sentinelObservers).toHaveLength(1))

    expect(screen.queryByText(/found/)).not.toBeInTheDocument()
  })

  it('loads the page after an empty one and counts its transfers', async () => {
    serveTransfers([], transfers.slice(0, 3))
    renderTransfersOnly()
    await waitFor(() => expect(sentinelObservers).toHaveLength(1))

    scrollToTheEnd()

    expect(await screen.findByText('3 outgoing payments found')).toBeInTheDocument()
    expect(screen.getAllByTestId('transaction-item')).toHaveLength(3)
  })

  it('reports 0 transfers only after the last page comes back empty', async () => {
    serveTransfers([], [])
    renderTransfersOnly()
    await waitFor(() => expect(sentinelObservers).toHaveLength(1))

    scrollToTheEnd()

    expect(await screen.findByText('0 outgoing payments found')).toBeInTheDocument()
  })

  it('shows the transfers of the new recipient when the filter changes to another single page', async () => {
    const firstRecipient = fakerChecksummedAddress()
    const secondRecipient = fakerChecksummedAddress()
    serveTransfersByRecipient({ [firstRecipient]: transfers.slice(0, 2), [secondRecipient]: transfers.slice(2, 5) })
    const searchFor = renderTransfersTo(firstRecipient)
    await screen.findByText('2 outgoing payments found')

    searchFor(secondRecipient)

    expect(await screen.findByText('3 outgoing payments found')).toBeInTheDocument()
    expect(screen.getAllByTestId('transaction-item')).toHaveLength(3)
  })

  it('passes on the new recipient page when it has as many transfers as the previous one', async () => {
    const firstRecipient = fakerChecksummedAddress()
    const secondRecipient = fakerChecksummedAddress()
    serveTransfersByRecipient({ [firstRecipient]: transfers.slice(0, 2), [secondRecipient]: transfers.slice(2, 4) })
    const onPagesChange = jest.fn()
    const searchFor = renderTransfersTo(firstRecipient, onPagesChange)
    await screen.findByText('2 outgoing payments found')

    searchFor(secondRecipient)

    await waitFor(() =>
      expect(onPagesChange).toHaveBeenLastCalledWith([{ next: null, results: transfers.slice(2, 4) }]),
    )
  })

  it('shows no count from the previous recipient while the new one loads', async () => {
    const firstRecipient = fakerChecksummedAddress()
    const secondRecipient = fakerChecksummedAddress()
    let releaseSecondRecipient = () => {}
    const secondRecipientRequested = new Promise<void>((resolve) => (releaseSecondRecipient = resolve))
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, async ({ request }) => {
        if (new URL(request.url).searchParams.get('to') === firstRecipient) {
          return HttpResponse.json({ next: null, results: transfers.slice(0, 2) })
        }
        await secondRecipientRequested
        return HttpResponse.json({ next: null, results: transfers.slice(2, 5) })
      }),
    )
    const searchFor = renderTransfersTo(firstRecipient)
    await screen.findByText('2 outgoing payments found')

    searchFor(secondRecipient)

    await waitFor(() => expect(screen.queryByText(/payments found/)).not.toBeInTheDocument())
    releaseSecondRecipient()
    expect(await screen.findByText('3 outgoing payments found')).toBeInTheDocument()
  })

  it('hides the count and shows the error when the new recipient fails to load', async () => {
    const firstRecipient = fakerChecksummedAddress()
    const secondRecipient = fakerChecksummedAddress()
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, ({ request }) =>
        new URL(request.url).searchParams.get('to') === firstRecipient
          ? HttpResponse.json({ next: null, results: transfers.slice(0, 2) })
          : HttpResponse.json({}, { status: 500 }),
      ),
    )
    const searchFor = renderTransfersTo(firstRecipient)
    await screen.findByText('2 outgoing payments found')

    searchFor(secondRecipient)

    expect(await screen.findByText('Error loading transactions')).toBeInTheDocument()
    expect(screen.queryByText(/payments found/)).not.toBeInTheDocument()
  })

  it('sends the recipient, token and dates of the filter to the outgoing transfers route', async () => {
    const filter = {
      to: fakerChecksummedAddress(),
      token_address: fakerChecksummedAddress(),
      execution_date__gte: '2026-01-01T00:00:00.000Z',
      execution_date__lte: '2026-01-31T23:59:59.999Z',
    }
    let requested = new URLSearchParams()
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, ({ request }) => {
        requested = new URL(request.url).searchParams
        return HttpResponse.json({ next: null, results: [] })
      }),
    )

    renderOutgoing({ transfers: 'true', ...filter })
    await screen.findByText('0 outgoing payments found')

    expect(Object.fromEntries(requested)).toMatchObject(filter)
  })

  it('asks for untrusted transfers too when suspicious transactions are shown', async () => {
    jest.spyOn(useChains, 'useHasFeature').mockReturnValue(true)
    let requested = new URLSearchParams()
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, ({ request }) => {
        requested = new URL(request.url).searchParams
        return HttpResponse.json({ next: null, results: [] })
      }),
    )
    render(<PaginatedTxns useTxns={useTxHistory} />, {
      routerProps: { pathname: AppRoutes.transactions.history, query: transfersTo(fakerChecksummedAddress()) },
      initialReduxState: {
        safeInfo: { data: historySafe, loading: false, loaded: true },
        settings: { ...settingsInitialState, hideSuspiciousTransactions: false },
      },
    })
    await screen.findByText('0 outgoing payments found')

    expect(requested.get('trusted')).toBe('false')
  })
})

const MULTISIG_TXS_URL = `${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/multisig-transactions`
const RECIPIENT = '0x23cbCbbC748c961E570Cfc05Ff65554ECB8955E9'

const renderOutgoing = (filter: Record<string, string>, push = jest.fn(() => Promise.resolve(true))) => {
  render(<PaginatedTxns useTxns={useTxHistory} />, {
    routerProps: {
      pathname: AppRoutes.transactions.history,
      query: { safe: `${TX_HISTORY_SAFE.shortName}:${TX_HISTORY_SAFE.address}`, type: 'Outgoing', ...filter },
      push,
    },
    initialReduxState: {
      safeInfo: { data: historySafe, loading: false, loaded: true },
    },
  })
  return push
}

describe('PaginatedTxns hint to show transfers', () => {
  beforeEach(() => {
    turnOnOutgoingTransfersFilter()
    jest.spyOn(useChains, 'useCurrentChain').mockReturnValue(sepolia)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('switches an empty recipient search to transfers and drops amount and nonce', async () => {
    server.use(http.get(MULTISIG_TXS_URL, () => HttpResponse.json({ next: null, previous: null, results: [] })))
    const push = renderOutgoing({ to: RECIPIENT, value: '699', nonce: '64' })

    fireEvent.click(await screen.findByRole('button', { name: 'Show payments' }))

    const { query } = (push.mock.calls[0] as unknown as [{ query: Record<string, string> }])[0]
    expect(query).toMatchObject({ type: 'Outgoing', to: RECIPIENT, transfers: 'true' })
    expect(query).not.toHaveProperty('value')
    expect(query).not.toHaveProperty('nonce')
  })

  it('shows no hint when the recipient search finds transactions', async () => {
    server.use(http.get(MULTISIG_TXS_URL, () => HttpResponse.json(lastPage)))
    renderOutgoing({ to: RECIPIENT })

    await screen.findAllByTestId('transaction-item')

    expect(screen.queryByRole('button', { name: 'Show payments' })).not.toBeInTheDocument()
  })

  it('shows no hint for an empty search without a recipient', async () => {
    server.use(http.get(MULTISIG_TXS_URL, () => HttpResponse.json({ next: null, previous: null, results: [] })))
    renderOutgoing({ nonce: '64' })

    await screen.findByText('0 outgoing transactions found')

    expect(screen.queryByRole('button', { name: 'Show payments' })).not.toBeInTheDocument()
  })

  it('offers the address called search, not payments, when the payments search is empty', async () => {
    server.use(http.get(OUTGOING_TRANSFERS_URL, () => HttpResponse.json({ next: null, results: [] })))
    renderOutgoing({ to: RECIPIENT, transfers: 'true' })

    expect(await screen.findByRole('button', { name: 'Search address called' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show payments' })).not.toBeInTheDocument()
  })

  it('switches an empty payments search to address called and drops the token', async () => {
    server.use(http.get(OUTGOING_TRANSFERS_URL, () => HttpResponse.json({ next: null, results: [] })))
    const push = renderOutgoing({ to: RECIPIENT, transfers: 'true', token_address: fakerChecksummedAddress() })

    fireEvent.click(await screen.findByRole('button', { name: 'Search address called' }))

    const { query } = (push.mock.calls[0] as unknown as [{ query: Record<string, string> }])[0]
    expect(query).toMatchObject({ type: 'Outgoing', to: RECIPIENT })
    expect(query).not.toHaveProperty('transfers')
    expect(query).not.toHaveProperty('token_address')
  })

  it('shows no address called hint when the payments search finds payments', async () => {
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, () => HttpResponse.json({ next: null, results: transfers.slice(0, 2) })),
    )
    renderOutgoing({ to: RECIPIENT, transfers: 'true' })

    await screen.findByText('2 outgoing payments found')

    expect(screen.queryByRole('button', { name: 'Search address called' })).not.toBeInTheDocument()
  })

  it('hides the hint of the previous search while the next one loads', async () => {
    const firstRecipient = fakerChecksummedAddress()
    const secondRecipient = fakerChecksummedAddress()
    let releaseSecondRecipient = () => {}
    const secondRecipientRequested = new Promise<void>((resolve) => (releaseSecondRecipient = resolve))
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, async ({ request }) => {
        if (new URL(request.url).searchParams.get('to') !== firstRecipient) {
          await secondRecipientRequested
        }
        return HttpResponse.json({ next: null, results: [] })
      }),
    )
    const searchFor = renderTransfersTo(firstRecipient)
    await screen.findByRole('button', { name: 'Search address called' })

    searchFor(secondRecipient)

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Search address called' })).not.toBeInTheDocument())
    releaseSecondRecipient()
    expect(await screen.findByRole('button', { name: 'Search address called' })).toBeInTheDocument()
  })

  it('shows no hint for an empty recipient page that still has a next page', async () => {
    Object.defineProperty(window, 'IntersectionObserver', { configurable: true, value: SentinelObserver })
    server.use(
      http.get(MULTISIG_TXS_URL, () =>
        HttpResponse.json({
          next: `${GATEWAY_URL}/next-page?cursor=limit%3D20%26offset%3D20`,
          previous: null,
          results: [],
        }),
      ),
    )
    renderOutgoing({ to: RECIPIENT })

    await screen.findByText('> 0 outgoing transactions found')

    expect(screen.queryByRole('button', { name: 'Show payments' })).not.toBeInTheDocument()
  })
})

describe('PaginatedTxns with the who was paid search off', () => {
  beforeEach(() => {
    jest.spyOn(useChains, 'useCurrentChain').mockReturnValue(sepolia)
    jest.spyOn(useChains, 'useHasFeature').mockReturnValue(false)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('searches address called for a who was paid link', async () => {
    const requestedRoutes: string[] = []
    server.use(
      http.get(OUTGOING_TRANSFERS_URL, () => {
        requestedRoutes.push('outgoing-transfers')
        return HttpResponse.json({ next: null, results: [] })
      }),
      http.get(MULTISIG_TXS_URL, () => {
        requestedRoutes.push('multisig-transactions')
        return HttpResponse.json({ next: null, previous: null, results: [] })
      }),
    )
    renderOutgoing({ to: RECIPIENT, transfers: 'true' })

    await screen.findByText('0 outgoing transactions found')

    expect(requestedRoutes).toEqual(['multisig-transactions'])
  })

  it('offers no payments search for an empty recipient search', async () => {
    server.use(http.get(MULTISIG_TXS_URL, () => HttpResponse.json({ next: null, previous: null, results: [] })))
    renderOutgoing({ to: RECIPIENT })

    await screen.findByText('0 outgoing transactions found')

    expect(screen.queryByRole('button', { name: 'Show payments' })).not.toBeInTheDocument()
  })
})
