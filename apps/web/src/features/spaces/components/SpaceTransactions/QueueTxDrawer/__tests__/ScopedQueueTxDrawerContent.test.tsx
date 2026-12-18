import { http, HttpResponse } from 'msw'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { act, render, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'
import { memberBuilder, memberUserBuilder } from '@/tests/builders/member'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { PendingStatus } from '@/store/pendingTxsSlice'
import { Severity, StatusGroup, type ThreatAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { setBaseUrl } from '@safe-global/store/gateway/cgwClient'
import QueueTxDrawer from '@safe-global/views/features/spaces/components/QueueTxDrawer/QueueTxDrawer'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import type { SectionsMode } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import useTxPreview from '@/components/tx/confirmation-views/useTxPreview'
import ScopedQueueTxDrawerContent from '../components/ScopedQueueTxDrawerContent'
import type { QueueTxEntry } from '../types'
import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  addressInfo,
  approveHashHexData,
  approveHashTxInfo,
  customTxInfo,
  detailsWithHexData,
  execTransactionHexData,
  execTransactionTxInfo,
  queueTxEntry,
  txAtNonce,
} from '../utils/test-helpers'
import type { CustomTransactionInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'

const SAFE_NONCE = 4
const mockMembers: { active: MemberDto[] } = { active: [] }
const mockHn = {
  show: false,
  authenticated: false,
  assessment: undefined as AsyncResult<ThreatAnalysisResults> | undefined,
  setTx: jest.fn(),
}
const CHAIN_ID = '1'
const mockPolicy: { transaction?: MetaTransactionData } = {}

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as jest.MockedFunction<typeof trackEvent>

jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({
    safe: { chainId: '1', nonce: 4, version: '1.4.1', owners: [], address: { value: '0x1' } },
    safeLoaded: true,
  }),
}))
jest.mock('@/components/tx/confirmation-views/useTxPreview', () => ({
  __esModule: true,
  default: jest.fn(() => [undefined, undefined, false]),
}))
jest.mock('@/hooks/useIsNestedSafeOwner', () => ({ useIsNestedSafeOwner: () => false }))
jest.mock('@/hooks/useSafeDisplayName', () => ({ useSafeDisplayName: () => 'Treasury' }))
jest.mock('@/features/hypernative/public/hooks/useShowHypernativeAssessment', () => ({
  useShowHypernativeAssessment: () => mockHn.show,
}))
jest.mock('@/features/hypernative/public/hooks/useHnQueueAssessmentResult', () => ({
  useHnQueueAssessmentResult: () => mockHn.assessment,
}))
jest.mock('@/features/hypernative/public/hooks/useHypernativeOAuth', () => ({
  useHypernativeOAuth: () => ({ isAuthenticated: mockHn.authenticated }),
}))
jest.mock('@/features/hypernative/public/hooks/useHnQueueAssessment', () => ({
  useHnQueueAssessment: () => ({ setTx: mockHn.setTx }),
}))
jest.mock('@/features/hypernative/public/components/HnQueueAssessment', () => ({
  __esModule: true,
  default: ({ safeTxHash, isAuthenticated }: { safeTxHash: string; isAuthenticated: boolean }) => (
    <span>
      Hypernative scan of {safeTxHash} {isAuthenticated ? 'signed in' : 'signed out'}
    </span>
  ),
}))
jest.mock('../hooks/useDrawerSimulation', () => ({
  ...jest.requireActual('../hooks/useDrawerSimulation'),
  useDrawerSimulation: () => ({ kind: 'unavailable', reason: 'Only signers can simulate' }),
}))
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuardTransaction', () => ({
  usePolicyGuardTransaction: () => mockPolicy.transaction,
}))
jest.mock('../../../Policies/PolicyGuardRules', () => ({
  __esModule: true,
  default: ({ transaction }: { transaction: MetaTransactionData }) => (
    <span>Rules of the call to {transaction.to}</span>
  ),
}))
jest.mock('../../../../public/hooks/useSpaceMembers', () => ({
  ...jest.requireActual('../../../../public/hooks/useSpaceMembers'),
  useSpaceMembersByStatus: () => ({ activeMembers: mockMembers.active, invitedMembers: [] }),
}))
jest.mock('../../PendingRowAction', () => ({ useIsNonceExecutingElsewhere: () => false }))
jest.mock('../../RowActionsMenu', () => ({ __esModule: true, default: () => <button>More actions</button> }))
jest.mock('../../QueueTxDetails', () => ({
  __esModule: true,
  default: {
    Type: () => <span>Contract call</span>,
    TypeIcon: () => <svg data-testid="type-icon" />,
    Summary: () => <span>approve</span>,
  },
}))
jest.mock('../components/DrawerPrimaryAction', () => ({
  __esModule: true,
  default: ({ action, onGoTo }: { action: { kind: string }; onGoTo?: () => void }) => (
    <button onClick={onGoTo}>Primary {action.kind}</button>
  ),
}))

const entryAt = (nonce: number, overrides: Partial<QueueTxEntry> = {}) =>
  queueTxEntry(txAtNonce(nonce, { txInfo: customTxInfo({ methodName: 'approve' }) }), {
    chainId: CHAIN_ID,
    nextNonce: SAFE_NONCE,
    ...overrides,
  })

const content = (entry: QueueTxEntry, all: QueueTxEntry[], mode: SectionsMode = 'default') => (
  <QueueTxDrawer open onClose={jest.fn()} ariaLabel="Transaction">
    <ScopedQueueTxDrawerContent
      entry={entry}
      all={all}
      signers={new Set()}
      onOpen={jest.fn()}
      navigation={{ onPrevious: jest.fn(), onNext: jest.fn(), hasPrevious: false, hasNext: false }}
      sections={{ mode, version: 0 }}
      onToggleSections={jest.fn()}
      linkCopied={false}
      onCopyLink={jest.fn()}
    />
  </QueueTxDrawer>
)

const renderContent = (entry: QueueTxEntry, all: QueueTxEntry[], mode?: SectionsMode) =>
  render(content(entry, all, mode))

const okScan: AsyncResult<ThreatAnalysisResults> = [
  {
    [StatusGroup.THREAT]: [{ severity: Severity.OK, type: 'NO_THREAT', title: 'No threat', description: '' }],
  } as unknown as ThreatAnalysisResults,
  undefined,
  false,
]

describe('ScopedQueueTxDrawerContent', () => {
  beforeEach(() => {
    mockHn.show = false
    mockHn.authenticated = false
    mockHn.assessment = undefined
    mockHn.setTx.mockClear()
    mockMembers.active = []
    mockPolicy.transaction = undefined
    setBaseUrl(GATEWAY_URL)
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () =>
        HttpResponse.json({ message: 'down' }, { status: 500 }),
      ),
    )
  })

  it('offers to go to the loaded blocker, with why in the footer', async () => {
    const entry = entryAt(5, { status: 'blocked', nextStatus: 'sign' })
    renderContent(entry, [entryAt(SAFE_NONCE), entry])

    expect(await screen.findByRole('button', { name: 'Primary goTo' })).toBeInTheDocument()
    expect(screen.getByText('#4 needs your signature first.')).toBeInTheDocument()
  })

  it('has no main action when the blocker is not loaded', async () => {
    const entry = entryAt(5, { status: 'blocked', nextStatus: 'sign' })
    renderContent(entry, [entry])

    expect(await screen.findByText('#4 needs your signature first.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Primary/ })).not.toBeInTheDocument()
  })

  it('titles the header with what the transaction does, and names the Safe and its network in the subtitle', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry])

    expect(await screen.findByRole('heading', { name: 'Call approve' })).toBeInTheDocument()
    expect(screen.getAllByText(/^Treasury/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Nonce #4/)).not.toBeInTheDocument()
    expect(within(screen.getByTestId('queue-tx-type-icon')).getByTestId('type-icon')).toBeInTheDocument()
  })

  it('tracks the transaction as viewed once, with its type', async () => {
    mockTrackEvent.mockClear()
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    const { rerender } = renderContent(entry, [entry])
    rerender(content(entry, [entry], 'expanded'))
    await screen.findByRole('button', { name: 'Primary sign' })

    const views = mockTrackEvent.mock.calls.filter(([event]) => event === SPACE_EVENTS.QUEUE_DRAWER_VIEWED)
    expect(views).toEqual([[SPACE_EVENTS.QUEUE_DRAWER_VIEWED, expect.objectContaining({ tx_type: 'Custom' })]])
  })

  it('shows the configurations of a transaction to a known policy guard in place of its Contract call section', async () => {
    const guard = addressInfo().value
    mockPolicy.transaction = { to: guard, value: '0', data: '0x' }
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry])

    expect(await screen.findByRole('button', { name: /^Policy configurations/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByText(`Rules of the call to ${guard}`)).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Contract call/ })).not.toBeInTheDocument()
  })

  it('keeps the Contract call section of a transaction to any other contract', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry])

    expect(await screen.findByRole('button', { name: /^Contract call/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Policy configurations/ })).not.toBeInTheDocument()
  })

  it('offers to sign a transaction the user can sign, without a hint', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry])

    expect(await screen.findByRole('button', { name: 'Primary sign' })).toBeInTheDocument()
  })

  it('shows that the details failed and a Security verdict from no checks run', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry])

    expect(await screen.findByText("Some details couldn't load")).toBeInTheDocument()
    expect(screen.getByText('Not run yet')).toBeInTheDocument()
  })

  it('leaves Hypernative out when the Safe is not eligible', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry], 'expanded')

    expect(await screen.findByText('Not run yet')).toBeInTheDocument()
    expect(screen.queryByText(/Hypernative scan/)).not.toBeInTheDocument()
  })

  it("counts the Hypernative scan of this transaction's hash in the Security verdict", async () => {
    mockHn.show = true
    mockHn.authenticated = true
    mockHn.assessment = okScan
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry], 'expanded')

    const safeTxHash = entry.item.transaction.id.split('_').pop()
    expect(await screen.findByText(`Hypernative scan of ${safeTxHash} signed in`)).toBeInTheDocument()
    expect(screen.getByText('1 of 2 passed')).toBeInTheDocument()
  })

  it('counts the scan as not run until the user signs in to Hypernative', async () => {
    mockHn.show = true
    mockHn.assessment = okScan
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    renderContent(entry, [entry], 'expanded')

    expect(await screen.findByText(/signed out/)).toBeInTheDocument()
    expect(screen.getByText('Not run yet')).toBeInTheDocument()
  })

  it('registers the transaction for the Hypernative scan once its details load, and drops it on close', async () => {
    mockHn.show = true
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    const details = transactionDetailsBuilder().with({ txId: entry.item.transaction.id }).build()
    server.use(http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json(details)))
    const { unmount } = renderContent(entry, [entry], 'expanded')

    await waitFor(() =>
      expect(mockHn.setTx).toHaveBeenCalledWith(expect.objectContaining({ txId: details.txId }), 'queue-tx-drawer'),
    )
    unmount()
    expect(mockHn.setTx).toHaveBeenLastCalledWith(undefined, 'queue-tx-drawer')
  })

  it('asks for the details again only when the row says someone signed', async () => {
    let requests = 0
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => {
        requests++
        return HttpResponse.json({ message: 'down' }, { status: 500 })
      }),
    )
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    const { rerender } = renderContent(entry, [entry])
    await waitFor(() => expect(requests).toBe(1))

    rerender(content({ ...entry }, [entry]))
    await act(() => Promise.resolve())
    expect(requests).toBe(1)

    const tx = entry.item.transaction
    const signed = {
      ...entry,
      item: {
        ...entry.item,
        transaction: {
          ...tx,
          executionInfo: multisigExecutionInfoBuilder().with({ nonce: SAFE_NONCE, confirmationsSubmitted: 9 }).build(),
        },
      },
    }
    rerender(content(signed, [signed]))
    await waitFor(() => expect(requests).toBe(2))
  })

  const serveDetails = (
    entry: QueueTxEntry,
    execution: Parameters<ReturnType<typeof multisigExecutionDetailsBuilder>['with']>[0],
  ) =>
    server.use(
      http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () =>
        HttpResponse.json(
          transactionDetailsBuilder()
            .with({
              txId: entry.item.transaction.id,
              detailedExecutionInfo: multisigExecutionDetailsBuilder().with(execution).build(),
            })
            .build(),
        ),
      ),
    )

  it('offers Notify to a Workspace member who still has to sign, by email with a link to this transaction', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    const signer = addressInfo()
    serveDetails(entry, { signers: [signer], confirmations: [], confirmationsRequired: 1 })
    mockMembers.active = [
      memberBuilder()
        .with({
          name: 'Max',
          alias: null,
          status: 'ACTIVE',
          user: memberUserBuilder().with({ address: signer.value, email: 'max@example.com' }).build(),
        })
        .build(),
    ]
    renderContent(entry, [entry])
    const url = new URL((await screen.findByRole('link', { name: /^Notify / })).getAttribute('href') ?? '')
    expect(decodeURIComponent(url.pathname)).toBe('max@example.com')
    expect(url.searchParams.get('body')).toContain(`tx=${entry.item.transaction.id}`)
  })

  it('tracks copying the transaction JSON', async () => {
    mockTrackEvent.mockClear()
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    serveDetails(entry, {})
    const { user } = renderWithUserEvent(content(entry, [entry], 'expanded'))

    await user.click(await screen.findByRole('tab', { name: 'JSON' }))
    await user.click(screen.getByRole('button', { name: 'Copy to clipboard' }))

    expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.QUEUE_DRAWER_DATA_COPIED, expect.anything())
  })

  it('hides "Untrusted transaction" while this browser signs or executes it', async () => {
    const entry = entryAt(SAFE_NONCE, { status: 'sign' })
    serveDetails(entry, { trusted: false })
    const { unmount } = renderContent(entry, [entry])
    expect(await screen.findByTestId('queue-tx-security-banner')).toHaveTextContent(/^Untrusted transaction/)
    unmount()

    const pendingTxs = {
      [entry.item.transaction.id]: {
        chainId: CHAIN_ID,
        safeAddress: entry.safeAddress,
        nonce: SAFE_NONCE,
        status: PendingStatus.SUBMITTING as const,
      },
    }
    render(content(entry, [entry]), { initialReduxState: { pendingTxs } })

    expect(await screen.findByRole('heading', { name: 'Call approve' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText("Some details couldn't load")).not.toBeInTheDocument())
    await act(() => Promise.resolve())
    expect(screen.queryByTestId('queue-tx-security-banner')).not.toBeInTheDocument()
  })

  describe('nested Safe transactions', () => {
    const nestedEntry = (txInfo: CustomTransactionInfo) =>
      queueTxEntry(txAtNonce(SAFE_NONCE, { txInfo }), { chainId: CHAIN_ID, nextNonce: SAFE_NONCE, status: 'sign' })

    const serveDetails = (entry: QueueTxEntry, hexData: string) => {
      const details = detailsWithHexData(hexData, entry.item.transaction.id)
      server.use(http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json(details)))
    }

    it('shows the original transaction the hash approves once the details load', async () => {
      const entry = nestedEntry(approveHashTxInfo())
      serveDetails(entry, approveHashHexData())
      renderContent(entry, [entry])

      expect(await screen.findByRole('link', { name: /^Open$/ })).toBeVisible()
      expect(screen.getByRole('button', { name: /^Original transaction/ })).toHaveAttribute('aria-expanded', 'true')
    })

    it('shows the original transaction an execTransaction runs once the details load', async () => {
      jest
        .mocked(useTxPreview)
        .mockReturnValue([
          { txInfo: customTxInfo({ methodName: 'addOwnerWithThreshold' }), txData: transactionDataBuilder().build() },
          undefined,
          false,
        ])
      const entry = nestedEntry(execTransactionTxInfo())
      serveDetails(entry, execTransactionHexData())
      renderContent(entry, [entry])

      expect(await screen.findByText('addOwnerWithThreshold')).toBeVisible()
      expect(screen.getByRole('link', { name: /^Open Safe/ })).toBeVisible()
    })

    it('leaves the original transaction out when the call data is neither an approval nor an execution', async () => {
      const entry = nestedEntry(approveHashTxInfo())
      serveDetails(entry, '0xa9059cbb')
      renderContent(entry, [entry])

      expect(await screen.findByRole('button', { name: /^Original transaction/ })).toBeInTheDocument()
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: /^Original transaction/ })).not.toBeInTheDocument(),
      )
    })

    it('leaves the original transaction out when the details failed to load', async () => {
      const entry = nestedEntry(approveHashTxInfo())
      renderContent(entry, [entry])

      expect(await screen.findByText("Some details couldn't load")).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Original transaction/ })).not.toBeInTheDocument()
    })
  })
})
