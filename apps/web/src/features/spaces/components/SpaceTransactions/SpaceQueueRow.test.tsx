import { faker } from '@faker-js/faker'
import type { TransactionInfo } from '@safe-global/store/gateway/types'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { PendingStatus } from '@/store/pendingTxsSlice'
import { fireEvent, render, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { Table, TableBody } from '@safe-global/views/components/ui/table'
import type { SpaceTransactionQueuedItem, WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { QueueNoteDisplay } from '@safe-global/views/features/spaces/components/SpaceQueue/columns'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { executionInfoBuilder, safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import * as useChains from '@/hooks/useChains'
import SpaceQueueRow, { Counterparty } from './SpaceQueueRow'
import { createActiveStore, createHighlightStore, QueueNavigationContext } from './SpaceQueueTable/queueNavigation'

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as jest.MockedFunction<typeof trackEvent>

jest.mock('@/components/transactions/TxSummary/QueueActions', () => ({
  __esModule: true,
  default: ({ tx }: { tx: SpaceTransactionQueuedItem['transaction'] }) => (
    <button>{tx.txStatus === 'AWAITING_EXECUTION' ? 'Execute' : 'Sign'}</button>
  ),
}))
jest.mock('./RowActionsMenu', () => ({ __esModule: true, default: () => <button>More</button> }))
jest.mock('./SignersTooltip', () => ({
  __esModule: true,
  default: ({ submitted, required }: { submitted: number; required: number }) => (
    <span data-testid="signature-gauge">
      {submitted}/{required}
    </span>
  ),
}))
jest.mock('./QueueRowSafeTag', () => ({ __esModule: true, default: () => <span data-testid="queue-safe-tag" /> }))

const party = () => ({ value: checksumAddress(faker.finance.ethereumAddress()), name: faker.person.fullName() })

const transfer = (direction: 'INCOMING' | 'OUTGOING') =>
  ({
    type: 'Transfer',
    direction,
    sender: party(),
    recipient: party(),
    transferInfo: { type: 'NATIVE_COIN', value: '1' },
  }) as TransactionInfo

describe('Counterparty', () => {
  it.each([
    ['to', transfer('OUTGOING')],
    ['from', transfer('INCOMING')],
    ['via', { type: 'Custom', methodName: 'multiSend', to: party() } as TransactionInfo],
    ['on', { type: 'Custom', methodName: 'approve', to: party() } as TransactionInfo],
    ['via', { type: 'SwapAndBridge' } as TransactionInfo],
    ['on', { type: 'SwapOrder' } as TransactionInfo],
  ])('shows "%s" as a lowercase grey word, not a pill', (word, txInfo) => {
    render(<Counterparty txInfo={txInfo} chainId="1" />)

    const join = screen.getByTestId('counterparty-join')
    expect(join).toHaveTextContent(new RegExp(`^${word}$`))
    expect(join).toHaveClass('text-muted-foreground', 'group-hover/transaction:text-foreground', 'w-8', 'shrink-0')
    expect(join).not.toHaveClass('capitalize', 'uppercase', 'rounded-md', 'bg-muted')
  })

  it('opens the party card on Enter and lets the keyboard reach its actions, with no browser title', async () => {
    const txInfo = transfer('OUTGOING')
    const { name, value } = (txInfo as { recipient: { name: string; value: string } }).recipient
    const { container, user } = renderWithUserEvent(<Counterparty txInfo={txInfo} chainId="1" />)

    expect(container.querySelector('[title]')).toBeNull()
    await user.tab()
    const trigger = screen.getByTestId('counterparty-party')
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveClass('outline-hidden', 'focus-visible:ring-[3px]', 'focus-visible:ring-ring/50')

    expect(screen.getByText(name, { selector: '[data-testid="counterparty-party"] span' })).not.toHaveClass('font-mono')
    await user.keyboard('{Enter}')
    const card = await screen.findByText(name, { selector: '[data-slot="popover-content"] *' })
    expect(card).toHaveClass('font-medium')
    expect(screen.getByText(value)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy' })).toHaveFocus())
  })

  it('says an unnamed party is not in the address book and shows its short address', async () => {
    const txInfo = { type: 'Custom', methodName: 'approve', to: { value: party().value } } as TransactionInfo
    const { value } = (txInfo as { to: { value: string } }).to
    const { user } = renderWithUserEvent(<Counterparty txInfo={txInfo} chainId="1" />)

    expect(screen.getByTestId('counterparty-party')).toHaveTextContent(shortenAddress(value))
    expect(screen.getByText(shortenAddress(value))).toHaveClass('font-mono', 'text-xs')
    await user.tab()
    await user.keyboard('{Enter}')

    expect(await screen.findByText('Not in your address book')).toBeInTheDocument()
  })

  it('shows a protocol by name, with no party card', () => {
    render(<Counterparty txInfo={{ type: 'SwapOrder' } as TransactionInfo} chainId="1" />)

    expect(screen.getByText('CoW Protocol')).toBeInTheDocument()
    expect(screen.queryByTestId('counterparty-party')).not.toBeInTheDocument()
  })

  it('shows nothing when the transaction has no other party', () => {
    render(<Counterparty txInfo={{ type: 'Custom', isCancellation: true } as TransactionInfo} chainId="1" />)

    expect(screen.queryByTestId('counterparty-join')).not.toBeInTheDocument()
  })
})

describe('SpaceQueueRow', () => {
  const safeAddress = checksumAddress(faker.finance.ethereumAddress())
  const item = (nonce: number, note: WorkspaceNoteDto | null = null): SpaceTransactionQueuedItem => ({
    type: 'TRANSACTION',
    conflictType: 'None',
    note,
    transaction: safeTxSummaryBuilder()
      .with({
        txStatus: 'AWAITING_CONFIRMATIONS',
        timestamp: faker.date.past().getTime(),
        executionInfo: executionInfoBuilder()
          .with({ nonce, confirmationsSubmitted: 1, confirmationsRequired: 2 })
          .build(),
      })
      .build(),
  })

  it.each([
    ['AWAITING_CONFIRMATIONS', 'confirm', 'Sign'],
    ['AWAITING_EXECUTION', 'execute', 'Execute'],
  ] as const)('tracks the Workspace action once for %s', (txStatus, action, name) => {
    mockTrackEvent.mockClear()
    const spaceId = faker.string.uuid()
    const queued = item(7)
    queued.transaction.txStatus = txStatus

    render(
      <Table>
        <TableBody>
          <SpaceQueueRow
            item={queued}
            chainId="1"
            status={action === 'execute' ? 'execute' : 'sign'}
            safeAddress={safeAddress}
          />
        </TableBody>
      </Table>,
      { routerProps: { query: { spaceId } } },
    )

    fireEvent.click(screen.getByRole('button', { name }))

    expect(mockTrackEvent.mock.calls).toEqual([
      [SPACE_EVENTS.TRANSACTION_INITIATED, { workspace_id: spaceId, action, entry_point: 'space_transactions' }],
    ])
  })

  it('does not track a click on a pending transaction as a Workspace action', () => {
    mockTrackEvent.mockClear()
    const queued = item(7)
    const pending = {
      chainId: '1',
      safeAddress,
      nonce: 7,
      status: PendingStatus.SIGNING,
      signerAddress: party().value,
    } as const

    render(
      <Table>
        <TableBody>
          <SpaceQueueRow item={queued} chainId="1" status="sign" safeAddress={safeAddress} />
        </TableBody>
      </Table>,
      { initialReduxState: { pendingTxs: { [queued.transaction.id]: pending } } },
    )

    fireEvent.click(screen.getByTestId('queue-row-pending-chip'))

    expect(mockTrackEvent).not.toHaveBeenCalled()
  })

  const renderRow = (props: {
    compact?: boolean
    status?: QueueStatus
    nextNonce?: number
    note?: WorkspaceNoteDto
    noteDisplay?: QueueNoteDisplay
  }) =>
    render(
      <Table>
        <TableBody>
          <SpaceQueueRow
            item={item(7, props.note)}
            noteDisplay={props.noteDisplay}
            chainId="1"
            status={props.status ?? 'sign'}
            nextNonce={props.nextNonce}
            safeAddress={safeAddress}
            compact={props.compact}
          />
        </TableBody>
      </Table>,
    )

  it.each([false, true])('keeps the nonce and the action in the row (compact: %s)', (compact) => {
    renderRow({ compact })

    const row = screen.getByTestId('space-queue-row')
    const cells = within(row).getAllByRole('cell')
    expect(cells[0]).toHaveTextContent('7')
    expect(within(cells[cells.length - 1]).getByRole('button', { name: 'Sign' })).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'More' })).toBeInTheDocument()
    expect(within(row).getByTestId('signature-gauge')).toHaveTextContent('1/2')
    expect(within(row).getByTestId('queue-safe-tag')).toBeInTheDocument()
  })

  it('pins the nonce and the action cells, so a table scrolling sideways keeps them in view', () => {
    renderRow({})

    const cells = within(screen.getByTestId('space-queue-row')).getAllByRole('cell')
    expect(cells).toHaveLength(7)
    expect(cells[0]).toHaveAttribute('data-pin', 'start')
    expect(cells[6]).toHaveAttribute('data-pin', 'end')
    cells.slice(1, 6).forEach((cell) => expect(cell).not.toHaveAttribute('data-pin'))
  })

  it('puts everything but the nonce in one cell when compact, with no type column or proposed time', () => {
    renderRow({ compact: true })

    const row = screen.getByTestId('space-queue-row')
    const cells = within(row).getAllByRole('cell')
    expect(cells).toHaveLength(2)
    expect(cells[1]).toHaveAttribute('colspan', '6')
    expect(row).not.toHaveClass('h-14')
  })

  it('shows Blocked by in place of the button when compact too', () => {
    renderRow({ compact: true, status: 'blocked', nextNonce: 5 })

    const row = screen.getByTestId('space-queue-row')
    expect(within(row).getByRole('button', { name: /Blocked by #5/ })).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Sign' })).not.toBeInTheDocument()
  })

  describe('opening the drawer', () => {
    const renderOpenable = (activeId?: string) => {
      const openTx = jest.fn()
      const active = createActiveStore()
      const row = item(7)
      active.set(activeId === 'self' ? row.transaction.id : activeId)
      const result = renderWithUserEvent(
        <QueueNavigationContext.Provider
          value={{ goTo: jest.fn(), highlights: createHighlightStore(), openTx, active }}
        >
          <Table>
            <TableBody>
              <SpaceQueueRow item={row} chainId="1" status="sign" safeAddress={safeAddress} />
            </TableBody>
          </Table>
        </QueueNavigationContext.Provider>,
      )
      return { ...result, openTx, id: row.transaction.id, active }
    }

    it('opens the transaction when the row is clicked', async () => {
      const { user, openTx, id } = renderOpenable()

      await user.click(within(screen.getByTestId('space-queue-row')).getAllByRole('cell')[0])

      expect(openTx).toHaveBeenCalledWith(id)
    })

    it('opens the transaction from the type tag and the summary, which only show a hint', async () => {
      const { user, openTx, id } = renderOpenable()

      await user.click(screen.getByTestId('queue-type-tag'))
      await user.click(screen.getByTestId('queue-summary'))

      expect(openTx).toHaveBeenNthCalledWith(1, id)
      expect(openTx).toHaveBeenNthCalledWith(2, id)
    })

    it('leaves the row buttons to their own action', async () => {
      const { user, openTx } = renderOpenable()

      await user.click(screen.getByRole('button', { name: 'Sign' }))
      await user.click(screen.getByRole('button', { name: 'More' }))

      expect(openTx).not.toHaveBeenCalled()
    })

    it('opens the transaction on Enter only when the row itself has the focus', async () => {
      const { user, openTx, id } = renderOpenable()

      screen.getByRole('button', { name: 'Sign' }).focus()
      await user.keyboard('{Enter}')
      expect(openTx).not.toHaveBeenCalled()

      screen.getByTestId('space-queue-row').focus()
      await user.keyboard('{Enter}')
      expect(openTx).toHaveBeenCalledWith(id)
    })

    it('marks the row the drawer shows, and only that row', () => {
      renderOpenable('self')
      expect(screen.getByTestId('space-queue-row')).toHaveAttribute('aria-current', 'true')
    })

    it('does not mark a row the drawer does not show', () => {
      renderOpenable('another')
      expect(screen.getByTestId('space-queue-row')).not.toHaveAttribute('aria-current')
    })

    it('keeps rows out of the tab order where no drawer can open', () => {
      renderRow({})
      expect(screen.getByTestId('space-queue-row')).toHaveAttribute('tabindex', '-1')
    })
  })

  describe('the Workspace note', () => {
    const note = workspaceNoteBuilder().build()
    const cellsOf = () => within(screen.getByTestId('space-queue-row')).getAllByRole('cell')

    beforeEach(() => {
      jest
        .spyOn(useChains, 'useHasFeature')
        .mockImplementation((feature) => [FEATURES.TX_NOTES, FEATURES.WORKSPACE_NOTES].includes(feature))
    })

    afterEach(() => jest.restoreAllMocks())

    it('sits in Details when there is no Note column', async () => {
      renderRow({ note, noteDisplay: 'inline' })

      expect(await within(cellsOf()[3]).findByTestId('queue-note')).toBeInTheDocument()
      expect(cellsOf()[4]).toBeEmptyDOMElement()
    })

    it.each(['icon', 'text'] as const)('sits in the Note column (%s)', async (noteDisplay) => {
      renderRow({ note, noteDisplay })

      expect(await within(cellsOf()[4]).findByTestId('queue-note')).toBeInTheDocument()
      expect(within(cellsOf()[3]).queryByTestId('queue-note')).not.toBeInTheDocument()
    })

    it('sits in the compact row', async () => {
      renderRow({ note, noteDisplay: 'inline', compact: true })

      expect(await screen.findByTestId('queue-note')).toBeInTheDocument()
    })

    it.each<[QueueStatus, number | undefined]>([
      ['waiting', undefined],
      ['blocked', 5],
      ['execute', undefined],
    ])('shows on a row the member cannot sign (%s)', async (status, nextNonce) => {
      renderRow({ note, noteDisplay: 'inline', status, nextNonce })

      expect(await screen.findByTestId('queue-note')).toBeInTheDocument()
    })

    it('shows its text only in the wide Note column', async () => {
      renderRow({ note, noteDisplay: 'text' })

      expect(await screen.findByText(note.text ?? '')).toBeInTheDocument()
    })

    it.each([false, true])('is not shown when the table leaves notes out (compact: %s)', async (compact) => {
      const shown = renderRow({ note, noteDisplay: 'inline', compact })
      await screen.findByTestId('queue-note')
      shown.unmount()

      renderRow({ note, noteDisplay: 'none', compact })

      expect(screen.queryByTestId('queue-note')).not.toBeInTheDocument()
      expect(cellsOf()).toHaveLength(compact ? 2 : 6)
    })
  })
})
