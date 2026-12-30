import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { useState, type ReactNode } from 'react'
import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { act, fireEvent, renderWithUserEvent, screen } from '@/tests/test-utils'
import type { SpaceQueueSection } from '../../../../hooks/useSpaceQueue'
import { buildQueueList } from '../../SpaceQueueTable/queueList'
import { createQueueDrawerBridge, QueueDrawerContext } from '../../SpaceQueueTable/queueNavigation'
import { isTxEntry } from '../utils/navigation'
import SpaceQueueTxDrawer from '..'
import { getDrawerLink } from '../utils/link'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'

vi.mock('@/services/analytics', async () =>
  (
    (await vi.importActual('@safe-global/test/mocks/analytics')) as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as MockedFunction<typeof trackEvent>

const mockContent = vi.fn()
vi.mock('../components/ScopedQueueTxDrawerContent', () => ({
  default: function MockContent(props: {
    entry: { item: { transaction: { id: string } } }
    navigation: { position?: string; onNext: () => void; onPrevious: () => void }
    sections: { mode: string }
    onCopyLink: () => void
  }) {
    mockContent(props)
    // Stands in for the simulation the content owns
    const [simulated, setSimulated] = useState(false)
    return (
      <div data-queue-tx-drawer="">
        <button>Showing {props.entry.item.transaction.id}</button>
        <span>{props.navigation.position}</span>
        <span>Sections {props.sections.mode}</span>
        <button onClick={() => setSimulated(true)}>Simulation {simulated ? 'successful' : 'not run'}</button>
        <button onClick={props.onCopyLink}>Copy link</button>
        <input aria-label="Search" />
      </div>
    )
  },
}))
vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('@/features/hypernative/public/components/HnQueueAssessmentProvider', () => ({
  HnQueueAssessmentProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const mockUseSpaceQueue = vi.fn()
vi.mock('../../../../hooks/useSpaceQueue', async () => ({
  ...(await vi.importActual('../../../../hooks/useSpaceQueue')),
  useSpaceQueue: (...args: unknown[]) => mockUseSpaceQueue(...args),
}))

const transactionItem = (nonce: number) =>
  ({
    type: 'TRANSACTION',
    conflictType: 'None',
    transaction: {
      id: faker.string.uuid(),
      timestamp: faker.date.past().getTime(),
      txStatus: 'AWAITING_CONFIRMATIONS',
      txInfo: { type: 'Custom', isCancellation: false },
      executionInfo: { type: 'MULTISIG', nonce, confirmationsRequired: 2, confirmationsSubmitted: 1 },
    },
  }) as SpaceTransactionQueuedItem

const safeAddress = checksumAddress(faker.finance.ethereumAddress())
const rows = [transactionItem(1), transactionItem(2), transactionItem(3)]
const sections: SpaceQueueSection[] = [
  { safeAddress, chains: [{ chainId: '1', items: [{ type: 'LABEL', label: 'Next' }, ...rows] }] },
]
const [first, second, third] = rows.map((row) => row.transaction.id)
const SPACE_ID = '5'

const toRows = (from: SpaceQueueSection[]) =>
  buildQueueList({ sections: from, collapsedSafes: new Set(), collapsedChains: new Set(), signers: new Set() }).filter(
    isTxEntry,
  )

type DrawerOptions = {
  visible?: string[]
  visibleRows?: ReturnType<typeof toRows>
  isComplete?: boolean
  loading?: boolean
  isError?: boolean
}

const renderDrawer = (txId?: string, options: DrawerOptions = {}) => {
  const { visible, visibleRows, isComplete, loading, isError } = {
    visible: [first, second, third],
    visibleRows: toRows(sections),
    isComplete: true,
    loading: false,
    isError: false,
    ...options,
  }
  const refetch = vi.fn()
  mockUseSpaceQueue.mockReturnValue({
    queue: loading || isError ? undefined : { sections, isComplete },
    isError,
    refetch,
  })
  const bridge = createQueueDrawerBridge()
  bridge.setVisible(visibleRows.filter((row) => visible.includes(row.item.transaction.id)))
  const reveal = vi.fn()
  bridge.setRevealer(reveal)
  const props = { spaceId: SPACE_ID, openTx: vi.fn(), closeTx: vi.fn() }
  const result = renderWithUserEvent(
    <QueueDrawerContext.Provider value={bridge}>
      <SpaceQueueTxDrawer txId={txId} {...props} />
    </QueueDrawerContext.Provider>,
  )
  return { ...result, ...props, bridge, reveal, refetch }
}

const pressInDrawer = (init: KeyboardEventInit) =>
  fireEvent.keyDown(screen.getByRole('button', { name: /^Showing/ }), init)

describe('SpaceQueueTxDrawer', () => {
  beforeEach(() => vi.clearAllMocks())

  it('stays closed without a transaction in the URL', () => {
    renderDrawer()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockContent).not.toHaveBeenCalled()
  })

  it('shows the transaction in the URL with where it sits among the rows the table shows', async () => {
    renderDrawer(second)

    expect(await screen.findByText(`Showing ${second}`)).toBeInTheDocument()
    expect(screen.getByText('2 of 3')).toBeInTheDocument()
  })

  it('reads the unfiltered queue', async () => {
    renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    expect(mockUseSpaceQueue).toHaveBeenCalledWith(SPACE_ID)
  })

  it('shows a transaction the filters hide from the table, without a position', async () => {
    renderDrawer(second, { visible: [first] })

    expect(await screen.findByText(`Showing ${second}`)).toBeInTheDocument()
    expect(screen.queryByText(/ of /)).not.toBeInTheDocument()
  })

  it('follows the rows the table shows as they change', async () => {
    const { bridge } = renderDrawer(second)
    await screen.findByText('2 of 3')

    act(() => {
      bridge.setVisible(toRows(sections).slice(1))
    })

    expect(screen.getByText('1 of 2')).toBeInTheDocument()
  })

  it('brings the opened row into view once, quietly', async () => {
    const { reveal } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    expect(reveal).toHaveBeenCalledTimes(1)
    expect(reveal).toHaveBeenCalledWith(expect.objectContaining({ safeAddress, chainId: '1', nonce: 2 }), second)
  })

  it('shows the loading state while the queue loads, not a missing transaction', () => {
    renderDrawer(second, { loading: true })

    expect(screen.getByLabelText('Loading transaction')).toBeInTheDocument()
    expect(screen.queryByText('Transaction not found')).not.toBeInTheDocument()
  })

  it('says when the transaction is not in the queue, and closes', async () => {
    const { user, closeTx } = renderDrawer('multisig_gone')

    expect(await screen.findByText('Transaction not found')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(closeTx).toHaveBeenCalled()
  })

  it('keeps the last transaction while it slides out', async () => {
    const { rerender, openTx, closeTx, bridge } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )

    expect(mockContent).toHaveBeenLastCalledWith(
      expect.objectContaining({ entry: expect.objectContaining({ key: `tx-${second}` }) }),
    )
  })

  it('closes on Escape', async () => {
    const { user, closeTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    await user.keyboard('{Escape}')

    expect(closeTx).toHaveBeenCalled()
  })

  it('steps to the next row with J and the previous one with K', async () => {
    const { openTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    pressInDrawer({ key: 'j' })
    expect(openTx).toHaveBeenLastCalledWith(third)

    pressInDrawer({ key: 'K' })
    expect(openTx).toHaveBeenLastCalledWith(first)
  })

  it('tracks each step with its direction, and no step past the ends', async () => {
    mockTrackEvent.mockClear()
    renderDrawer(first)
    await screen.findByText(`Showing ${first}`)

    pressInDrawer({ key: 'k' })
    pressInDrawer({ key: 'j' })

    expect(mockTrackEvent.mock.calls).toEqual([
      [SPACE_EVENTS.QUEUE_DRAWER_NAVIGATED, { workspace_id: SPACE_ID, direction: 'next' }],
    ])
  })

  it('tracks expanding and collapsing every section', async () => {
    mockTrackEvent.mockClear()
    renderDrawer(second)
    await screen.findByText('Sections default')

    pressInDrawer({ key: 'e' })
    await screen.findByText('Sections expanded')
    pressInDrawer({ key: 'e' })
    await screen.findByText('Sections collapsed')

    expect(mockTrackEvent.mock.calls).toEqual([
      [SPACE_EVENTS.QUEUE_DRAWER_SECTIONS_TOGGLED, { workspace_id: SPACE_ID, mode: 'expanded' }],
      [SPACE_EVENTS.QUEUE_DRAWER_SECTIONS_TOGGLED, { workspace_id: SPACE_ID, mode: 'collapsed' }],
    ])
  })

  it('tracks copying the link to the transaction', async () => {
    mockTrackEvent.mockClear()
    const { user } = renderDrawer(second)

    await user.click(await screen.findByRole('button', { name: 'Copy link' }))

    expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.QUEUE_DRAWER_LINK_COPIED, { workspace_id: SPACE_ID })
  })

  it('does not step past the first or the last row', async () => {
    const { openTx } = renderDrawer(first)
    await screen.findByText(`Showing ${first}`)

    pressInDrawer({ key: 'k' })

    expect(openTx).not.toHaveBeenCalled()
  })

  it('expands every section with E, then collapses them, and starts from the defaults when reopened', async () => {
    const { rerender, openTx, closeTx, bridge } = renderDrawer(second)
    await screen.findByText('Sections default')

    pressInDrawer({ key: 'e' })
    expect(await screen.findByText('Sections expanded')).toBeInTheDocument()

    pressInDrawer({ key: 'e' })
    expect(await screen.findByText('Sections collapsed')).toBeInTheDocument()

    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )
    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} txId={third} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )
    expect(await screen.findByText('Sections default')).toBeInTheDocument()
  })

  it.each([
    ['with a modifier', { key: 'j', ctrlKey: true }],
    ['with shift', { key: 'J', shiftKey: true }],
    ['when held down', { key: 'j', repeat: true }],
  ])('ignores the keys pressed %s', async (_case, event) => {
    const { openTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    pressInDrawer(event)

    expect(openTx).not.toHaveBeenCalled()
  })

  it('ignores the keys typed into a field', async () => {
    const { user, openTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'jk')

    expect(openTx).not.toHaveBeenCalled()
  })

  it('ignores the keys while the focus is outside the drawer', async () => {
    const { openTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)

    fireEvent.keyDown(document.body, { key: 'j' })

    expect(openTx).not.toHaveBeenCalled()
  })

  it.each([
    ['a menu', { role: 'menu' }],
    ['a modal dialog', { role: 'dialog', 'aria-modal': 'true' }],
    ['a modal alert dialog', { role: 'alertdialog', 'aria-modal': 'true' }],
  ])('ignores the keys while %s is open over the drawer', async (_case, attributes) => {
    const { openTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)
    const overlay = document.createElement('div')
    Object.entries(attributes).forEach(([name, value]) => overlay.setAttribute(name, value))
    document.body.appendChild(overlay)

    pressInDrawer({ key: 'j' })

    expect(openTx).not.toHaveBeenCalled()
    overlay.remove()
  })

  it('keeps the keys while a non-modal dialog, like a popover, is open', async () => {
    const { openTx } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)
    const popover = document.createElement('div')
    popover.setAttribute('role', 'dialog')
    document.body.appendChild(popover)

    pressInDrawer({ key: 'j' })

    expect(openTx).toHaveBeenLastCalledWith(third)
    popover.remove()
  })

  it('starts the next transaction with its simulation not run', async () => {
    const { user, rerender, openTx, closeTx, bridge } = renderDrawer(second)
    await user.click(await screen.findByRole('button', { name: 'Simulation not run' }))
    expect(screen.getByRole('button', { name: 'Simulation successful' })).toBeInTheDocument()

    pressInDrawer({ key: 'j' })
    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} txId={third} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )

    expect(await screen.findByText(`Showing ${third}`)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Simulation not run' })).toBeInTheDocument()
  })

  it('opens a row of the filtered table that the unfiltered queue has not loaded, without queue-wide claims', async () => {
    const capped = transactionItem(9)
    const filteredRows = toRows([
      { safeAddress, chains: [{ chainId: '1', items: [{ type: 'LABEL', label: 'Next' }, rows[0], capped] }] },
    ])
    renderDrawer(capped.transaction.id, { visible: [first, capped.transaction.id], visibleRows: filteredRows })

    expect(await screen.findByText(`Showing ${capped.transaction.id}`)).toBeInTheDocument()
    expect(screen.queryByText('Transaction not found')).not.toBeInTheDocument()
    expect(screen.getByText('2 of 2')).toBeInTheDocument()
    const props = mockContent.mock.lastCall?.[0]
    expect(props.all).toHaveLength(1)
    expect(props.entry).toMatchObject({ nextNonce: undefined, nextStatus: undefined, conflict: undefined })
  })

  it('refreshes a filtered fallback row when its data changes, keeping its own status', async () => {
    const capped = transactionItem(9)
    const filteredRows = toRows([
      { safeAddress, chains: [{ chainId: '1', items: [{ type: 'LABEL', label: 'Queued' }, capped] }] },
    ])
    const { bridge } = renderDrawer(capped.transaction.id, {
      visible: [capped.transaction.id],
      visibleRows: filteredRows,
    })
    await screen.findByText(`Showing ${capped.transaction.id}`)
    expect(mockContent.mock.lastCall?.[0].entry.status).toBe('waiting')

    act(() => {
      bridge.setVisible([{ ...filteredRows[0], status: 'sign' }])
    })

    expect(mockContent.mock.lastCall?.[0].entry.status).toBe('sign')
  })

  it('shows an error with Retry when the queue fails to load', async () => {
    const { user, refetch } = renderDrawer(second, { isError: true })

    expect(screen.queryByLabelText('Loading transaction')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalled()
  })

  it('keeps the last queue while closed instead of rebuilding it on every poll', async () => {
    const { rerender, openTx, closeTx, bridge } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)
    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )
    const closedAll = mockContent.mock.lastCall?.[0].all

    mockUseSpaceQueue.mockReturnValue({ queue: { sections: [...sections], isComplete: true } })
    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )

    expect(mockContent.mock.lastCall?.[0].all).toBe(closedAll)
  })

  it('stops listening once closed', async () => {
    const { rerender, openTx, closeTx, bridge } = renderDrawer(second)
    await screen.findByText(`Showing ${second}`)
    const inside = screen.getByRole('button', { name: /^Showing/ })
    rerender(
      <QueueDrawerContext.Provider value={bridge}>
        <SpaceQueueTxDrawer spaceId={SPACE_ID} openTx={openTx} closeTx={closeTx} />
      </QueueDrawerContext.Provider>,
    )

    fireEvent.keyDown(inside, { key: 'j' })

    expect(openTx).not.toHaveBeenCalled()
  })
})

describe('getDrawerLink', () => {
  it('keeps the page and the open transaction, without a flow’s Safe', () => {
    expect(getDrawerLink('https://app.safe.global/spaces/transactions?spaceId=5&safe=eth:0x1&chain=eth', 'tx1')).toBe(
      'https://app.safe.global/spaces/transactions?spaceId=5&tx=tx1',
    )
  })
})
