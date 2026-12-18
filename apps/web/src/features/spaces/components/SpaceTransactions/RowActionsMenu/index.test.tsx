import type { ReactElement } from 'react'
import { faker } from '@faker-js/faker'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import userEvent from '@testing-library/user-event'
import { act, fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { trackEvent } from '@/services/analytics'
import { REJECT_TX_EVENTS } from '@/services/analytics/events/reject-tx'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import RowActionsMenu, { getTxLink } from '.'
import { DeleteTxDialogProvider } from './DeleteTxDialog'

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as jest.MockedFunction<typeof trackEvent>

const mockSetTxFlow = jest.fn()
jest.mock('@/components/tx-flow/safe-scope/useSetScopedTxFlow', () => ({
  __esModule: true,
  default: () => mockSetTxFlow,
}))

const mockIsOk = { current: true }
jest.mock('@/components/common/CheckWallet', () => ({
  __esModule: true,
  default: ({ children }: { children: (ok: boolean) => ReactElement }) => children(mockIsOk.current),
}))

jest.mock('@/components/tx-flow/flows/TokenTransferFlow', () => ({
  TokenTransferFlow: (props: { txNonce: number }) => <div>transfer flow {props.txNonce}</div>,
}))
jest.mock('@/components/tx-flow/flows/RejectTx', () => ({
  __esModule: true,
  default: (props: { txNonce: number }) => <div>reject flow {props.txNonce}</div>,
}))

const mockIsNonceDeletable = jest.fn<boolean, [number]>(() => true)
jest.mock('@/components/tx-flow/flows/ReplaceTx', () => ({
  useIsNonceDeletable: (nonce: number) => mockIsNonceDeletable(nonce),
}))
jest.mock('@/components/tx-flow/flows/ReplaceTx/DeleteTxModal', () => ({
  __esModule: true,
  default: (props: { safeTxHash: string; onClose: () => void }) => (
    <div>
      delete modal {props.safeTxHash}
      <button onClick={props.onClose}>close delete modal</button>
    </div>
  ),
}))

jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({
    initial,
    children,
  }: {
    initial: { chainId: string; safeAddress: string }
    children: ReactElement
  }) => (
    <div data-testid="delete-scope" data-chain-id={initial.chainId} data-safe-address={initial.safeAddress}>
      {children}
    </div>
  ),
}))

const mockWallet: { current: { address: string } | null } = { current: null }
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: () => mockWallet.current,
}))

const mockIsSafeOwner = { current: true }
jest.mock('@/hooks/useIsSafeOwner', () => ({ __esModule: true, default: () => mockIsSafeOwner.current }))

const mockGetTxDetails = jest.fn()
jest.mock('@safe-global/store/gateway/AUTO_GENERATED/transactions', () => ({
  ...jest.requireActual('@safe-global/store/gateway/AUTO_GENERATED/transactions'),
  useTransactionsGetTransactionByIdV1Query: (args: unknown) => mockGetTxDetails(args),
}))

const mockSafeAddress = checksumAddress(faker.finance.ethereumAddress())
const safeAddress = mockSafeAddress
const mockChain = chainBuilder()
  .with({ chainId: '137', shortName: 'pol', features: [FEATURES.DELETE_TX] as Chain['features'] })
  .build()
jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  useSafeScope: () => ({ chainId: '137', safeAddress: mockSafeAddress }),
}))
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [mockChain] }),
  useChain: (chainId: string) => (chainId === '137' ? mockChain : undefined),
  useCurrentChain: () => mockChain,
  useHasFeature: () => false,
}))

const tx = (nonce: number): Transaction =>
  ({
    id: `multisig_${safeAddress}_${faker.string.hexadecimal({ length: 64 })}`,
    txStatus: 'AWAITING_CONFIRMATIONS',
    executionInfo: { type: 'MULTISIG', nonce, confirmationsRequired: 2, confirmationsSubmitted: 1 },
  }) as Transaction

const spaceId = faker.string.uuid()

const renderMenu = (transaction: Transaction, canReject = true, nonceTaken = false) =>
  render(
    <DeleteTxDialogProvider>
      <RowActionsMenu tx={transaction} canReject={canReject} nonceTaken={nonceTaken} />
    </DeleteTxDialogProvider>,
    { routerProps: { query: { spaceId } } },
  )

const workspaceStarts = () =>
  mockTrackEvent.mock.calls.filter(([event]) => event.action === SPACE_EVENTS.TRANSACTION_INITIATED.action)

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /More actions/ }))

describe('RowActionsMenu', () => {
  beforeEach(() => {
    mockSetTxFlow.mockReset()
    mockTrackEvent.mockClear()
    mockIsOk.current = true
    mockWallet.current = null
    mockIsSafeOwner.current = true
    mockIsNonceDeletable.mockReturnValue(true)
    mockGetTxDetails.mockReset().mockReturnValue({ currentData: undefined })
  })

  it('opens a transfer with the same nonce to replace the transaction', async () => {
    renderMenu(tx(12))
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Replace with a transfer' }))

    render(mockSetTxFlow.mock.calls[0][0])
    expect(screen.getByText('transfer flow 12')).toBeInTheDocument()
  })

  it('opens an on-chain rejection of the nonce', async () => {
    renderMenu(tx(7))
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }))

    render(mockSetTxFlow.mock.calls[0][0])
    expect(screen.getByText('reject flow 7')).toBeInTheDocument()
  })

  it('opens the same flows from the drawer\'s labelled "More actions" button', async () => {
    render(
      <DeleteTxDialogProvider>
        <RowActionsMenu tx={tx(9)} canReject labelled={{ variant: 'outline' }} />
      </DeleteTxDialogProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }))

    render(mockSetTxFlow.mock.calls[0][0])
    expect(screen.getByText('reject flow 9')).toBeInTheDocument()
  })

  it("leaves Copy link out of the drawer's menu, which has its own", async () => {
    render(
      <DeleteTxDialogProvider>
        <RowActionsMenu tx={tx(9)} canReject labelled={{ variant: 'outline' }} />
      </DeleteTxDialogProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))

    expect(await screen.findByRole('menuitem', { name: 'Reject' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Copy link' })).not.toBeInTheDocument()
  })

  it('does not offer a second rejection of a nonce', async () => {
    renderMenu(tx(7), false)
    openMenu()

    expect(await screen.findByRole('menuitem', { name: 'Reject' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('menuitem', { name: 'Replace with a transfer' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('disables replacing and rejecting while another transaction at the nonce is executing, and says why', async () => {
    renderMenu(tx(7), true, true)
    openMenu()

    const reject = await screen.findByRole('menuitem', { name: 'Reject' })
    expect(reject).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('menuitem', { name: 'Replace with a transfer' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.hover(reject.parentElement!)
    expect(
      await screen.findByText('Another transaction at #7 is executing. Available if it fails.'),
    ).toBeInTheDocument()
  })

  it('explains why a nonce cannot be rejected twice', async () => {
    renderMenu(tx(7), false)
    openMenu()

    const item = await screen.findByRole('menuitem', { name: 'Reject' })
    await userEvent.hover(item.parentElement!)
    expect(await screen.findByText('Transaction with nonce 7 already has a reject transaction')).toBeInTheDocument()
  })

  it('explains a rejected nonce to a wallet that cannot sign', async () => {
    mockIsOk.current = false
    renderMenu(tx(7), false)
    openMenu()

    const item = await screen.findByRole('menuitem', { name: 'Reject' })
    await userEvent.hover(item.parentElement!)
    expect(await screen.findByText('Transaction with nonce 7 already has a reject transaction')).toBeInTheDocument()
  })

  it('tracks replacing the transaction', async () => {
    renderMenu(tx(12))
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Replace with a transfer' }))

    expect(mockTrackEvent).toHaveBeenCalledWith(REJECT_TX_EVENTS.REPLACE_TX_BUTTON, undefined)
  })

  it('tracks rejecting the transaction on-chain', async () => {
    renderMenu(tx(7))
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }))

    expect(mockTrackEvent).toHaveBeenCalledWith(REJECT_TX_EVENTS.REJECT_ONCHAIN_BUTTON, undefined)
  })

  it('tracks replacing the transaction once as a transaction started from the Workspace', async () => {
    renderMenu(tx(12))
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Replace with a transfer' }))

    expect(workspaceStarts()).toEqual([
      [
        SPACE_EVENTS.TRANSACTION_INITIATED,
        { workspace_id: spaceId, action: 'replace', entry_point: 'space_transactions' },
      ],
    ])
  })

  it('tracks the entry point it is given, such as the drawer', async () => {
    render(
      <DeleteTxDialogProvider>
        <RowActionsMenu tx={tx(7)} canReject entryPoint="queue_drawer" />
      </DeleteTxDialogProvider>,
      { routerProps: { query: { spaceId } } },
    )
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }))

    expect(workspaceStarts()).toEqual([
      [SPACE_EVENTS.TRANSACTION_INITIATED, { workspace_id: spaceId, action: 'reject', entry_point: 'queue_drawer' }],
    ])
  })

  it('tracks rejecting the transaction once as a transaction started from the Workspace', async () => {
    renderMenu(tx(7))
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }))

    expect(workspaceStarts()).toEqual([
      [
        SPACE_EVENTS.TRANSACTION_INITIATED,
        { workspace_id: spaceId, action: 'reject', entry_point: 'space_transactions' },
      ],
    ])
  })

  it('does not track a disabled rejection', async () => {
    renderMenu(tx(7), false)
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reject' }))

    expect(mockTrackEvent).not.toHaveBeenCalled()
  })

  it('disables replacing and rejecting for a wallet that cannot sign, but still copies the link', async () => {
    mockIsOk.current = false
    renderMenu(tx(7))
    openMenu()

    expect(await screen.findByRole('menuitem', { name: 'Replace with a transfer' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByRole('menuitem', { name: 'Reject' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('menuitem', { name: 'Copy link' })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it.each([
    ['Replace with a transfer', 'Only signers of this Safe can replace it.'],
    ['Reject', 'Only signers of this Safe can reject it.'],
  ])('tells a connected wallet that does not sign for the Safe why %s is disabled', async (name, reason) => {
    mockIsOk.current = false
    mockIsSafeOwner.current = false
    mockWallet.current = { address: checksumAddress(faker.finance.ethereumAddress()) }
    renderMenu(tx(7))
    openMenu()

    const item = await screen.findByRole('menuitem', { name })
    await userEvent.hover(item.closest('[data-slot="tooltip-trigger"]')!)
    expect(await screen.findByText(reason)).toBeInTheDocument()
  })

  it('copies the link to the transaction in the Safe of the row', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const transaction = tx(7)

    renderMenu(transaction)
    openMenu()
    await act(async () => {
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Copy link' }))
    })

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const url = new URL(writeText.mock.calls[0][0])
    expect(url.pathname).toBe('/transactions/tx')
    expect(url.searchParams.get('safe')).toBe(`pol:${safeAddress}`)
    expect(url.searchParams.get('id')).toBe(transaction.id)
  })
})

describe('RowActionsMenu delete', () => {
  const proposer = checksumAddress(faker.finance.ethereumAddress())
  const safeTxHash = faker.string.hexadecimal({ length: 64 })
  const details = (proposerAddress: string) => ({
    currentData: {
      detailedExecutionInfo: { type: 'MULTISIG', safeTxHash, proposer: { value: proposerAddress } },
    },
  })

  beforeEach(() => {
    mockIsOk.current = true
    mockIsNonceDeletable.mockReset().mockReturnValue(true)
    mockWallet.current = { address: proposer }
    mockGetTxDetails.mockReset().mockReturnValue(details(proposer))
  })

  it('lets the proposer delete the transaction from the scoped Safe, after the other actions', async () => {
    const transaction = tx(9)
    renderMenu(transaction)
    openMenu()

    const deleteItem = await screen.findByRole('menuitem', { name: 'Delete from queue' })
    expect(deleteItem).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Replace with a transfer',
      'Reject',
      'Copy link',
      'Delete from queue',
    ])
    expect(mockGetTxDetails).toHaveBeenCalledWith({ chainId: '137', id: transaction.id })
    expect(mockIsNonceDeletable).toHaveBeenCalledWith(9)

    fireEvent.click(deleteItem)
    expect(await screen.findByText(`delete modal ${safeTxHash}`)).toBeInTheDocument()
    expect(screen.getByTestId('delete-scope')).toHaveAttribute('data-chain-id', '137')
    expect(screen.getByTestId('delete-scope')).toHaveAttribute('data-safe-address', mockSafeAddress)

    fireEvent.click(screen.getByRole('button', { name: 'close delete modal' }))
    expect(screen.queryByText(/delete modal/)).not.toBeInTheDocument()
  })

  it('keeps the delete confirmation open when the row leaves the list', async () => {
    const transaction = tx(9)
    const { rerender } = renderMenu(transaction)
    openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete from queue' }))
    expect(await screen.findByText(`delete modal ${safeTxHash}`)).toBeInTheDocument()

    rerender(<DeleteTxDialogProvider>{null}</DeleteTxDialogProvider>)

    expect(screen.getByText(`delete modal ${safeTxHash}`)).toBeInTheDocument()
  })

  it('loads the details only once the menu is opened', () => {
    renderMenu(tx(9))
    expect(mockGetTxDetails).not.toHaveBeenCalled()
  })

  it('lets a proposer whose wallet cannot sign still delete', async () => {
    mockIsOk.current = false
    renderMenu(tx(9))
    openMenu()

    expect(await screen.findByRole('menuitem', { name: 'Delete from queue' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  const expectBlockedWithReason = async (reason: string) => {
    const item = await screen.findByRole('menuitem', { name: 'Delete from queue' })
    expect(item).toHaveAttribute('aria-disabled', 'true')
    await userEvent.hover(item.parentElement!)
    expect(await screen.findByText(reason)).toBeInTheDocument()
  }

  it('explains why a transaction that would leave a nonce gap cannot be deleted', async () => {
    mockIsNonceDeletable.mockReturnValue(false)
    renderMenu(tx(9))
    openMenu()

    await expectBlockedWithReason('Delete the later transactions first, or replace this one.')
  })

  it('shows deleting as disabled to a wallet that did not propose the transaction', async () => {
    mockGetTxDetails.mockReturnValue(details(checksumAddress(faker.finance.ethereumAddress())))
    renderMenu(tx(9))
    openMenu()

    await expectBlockedWithReason('Only the person who proposed it can delete it.')
  })

  it('shows deleting as disabled and skips loading the details without a connected wallet', async () => {
    mockWallet.current = null
    renderMenu(tx(9))
    openMenu()

    await expectBlockedWithReason('Only the person who proposed it can delete it.')
    expect(mockGetTxDetails).not.toHaveBeenCalledWith(expect.objectContaining({ id: expect.any(String) }))
  })
})

describe('getTxLink', () => {
  it('keeps the Workspace in the link', () => {
    const spaceId = faker.string.uuid()
    const link = getTxLink({
      origin: 'https://app.safe.global',
      chainShortName: 'eth',
      safeAddress,
      txId: 'tx1',
      spaceId,
    })

    expect(link).toBe(`https://app.safe.global/transactions/tx?safe=eth:${safeAddress}&id=tx1&spaceId=${spaceId}`)
  })
})
