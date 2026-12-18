import type { ReactElement } from 'react'
import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { executionInfoBuilder, safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import { render, renderWithUserEvent, screen } from '@/tests/test-utils'
import { PendingStatus, type PendingTx } from '@/store/pendingTxsSlice'
import DrawerPrimaryAction from '../components/DrawerPrimaryAction'
import type { QueueTxEntry } from '../types'
import type { DrawerAction } from '../utils/actions'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'

const mockSetTxFlow = jest.fn()

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as jest.MockedFunction<typeof trackEvent>

jest.mock('@/components/tx-flow/safe-scope/useSetScopedTxFlow', () => ({
  __esModule: true,
  default: () => mockSetTxFlow,
}))
jest.mock('@/components/common/CheckWallet', () => ({
  __esModule: true,
  default: ({ children }: { children: (ok: boolean) => ReactElement }) => children(true),
}))
jest.mock('@/components/tx-flow/flows/ConfirmTxFlow', () => ({
  ConfirmTxFlow: ({ txSummary }: { txSummary: Transaction }) => <div>confirm flow {txSummary.id}</div>,
}))
jest.mock('@/hooks/coreSDK/safeCoreSDK', () => ({ useSafeSDK: () => ({}) }))
jest.mock('@/hooks/useNestedSafeOwners', () => ({ useNestedSafeOwners: () => [] }))
jest.mock('@/hooks/useIsSafeOwner', () => ({ __esModule: true, default: () => true }))
const SIGNER = '0x1F9090aaE28b8a3dCeaDf281B0F12828e676c326'
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: () => ({ address: SIGNER }),
  useSigner: () => undefined,
}))
jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: { nonce: 4 }, safeLoaded: true }),
}))
jest.mock('../../PendingRowAction', () => ({
  PendingRowAction: () => <span>Pending chip</span>,
  NonceTakenAction: ({ nonce }: { nonce: number }) => <button disabled>Taken at #{nonce}</button>,
}))

const entry = (txStatus: Transaction['txStatus']): QueueTxEntry =>
  ({
    kind: 'transaction',
    item: {
      type: 'TRANSACTION',
      conflictType: 'None',
      transaction: safeTxSummaryBuilder()
        .with({
          txStatus,
          txInfo: { type: 'Custom', isCancellation: false } as Transaction['txInfo'],
          executionInfo: executionInfoBuilder()
            .with({
              nonce: 4,
              confirmationsSubmitted: 1,
              confirmationsRequired: 2,
              missingSigners: [{ value: SIGNER }],
            })
            .build(),
        })
        .build(),
    },
  }) as QueueTxEntry

const renderAction = (action: DrawerAction, txStatus: Transaction['txStatus'] = 'AWAITING_CONFIRMATIONS') => {
  const onGoTo = jest.fn()
  const queued = entry(txStatus)
  const pendingTx = { status: PendingStatus.PROCESSING } as PendingTx
  const result = renderWithUserEvent(
    <DrawerPrimaryAction entry={queued} action={action} pendingTx={pendingTx} onGoTo={onGoTo} />,
  )
  return { ...result, onGoTo, id: queued.item.transaction.id }
}

describe('DrawerPrimaryAction', () => {
  beforeEach(() => {
    mockSetTxFlow.mockReset()
    mockTrackEvent.mockClear()
  })

  it.each([
    ['confirm', { kind: 'sign' } as const, 'AWAITING_CONFIRMATIONS', 'Sign'],
    ['execute', { kind: 'execute' } as const, 'AWAITING_EXECUTION', 'Execute'],
  ] as const)('tracks a %s started from the drawer', async (action, drawerAction, txStatus, name) => {
    const { user } = renderAction(drawerAction, txStatus)

    await user.click(screen.getByRole('button', { name }))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: SPACE_EVENTS.TRANSACTION_INITIATED.action }),
      expect.objectContaining({ action, entry_point: 'queue_drawer' }),
    )
  })

  it('opens the confirmation flow the row opens, to sign, labelled Sign as in the row', async () => {
    const { user, id } = renderAction({ kind: 'sign' })

    await user.click(screen.getByRole('button', { name: 'Sign' }))

    expect(mockSetTxFlow).toHaveBeenCalledWith(expect.anything(), undefined, false)
    render(mockSetTxFlow.mock.calls[0][0])
    expect(screen.getByText(`confirm flow ${id}`)).toBeInTheDocument()
  })

  it('opens the confirmation flow the row opens, to execute', async () => {
    const { user, id } = renderAction({ kind: 'execute' }, 'AWAITING_EXECUTION')

    await user.click(screen.getByRole('button', { name: 'Execute' }))

    render(mockSetTxFlow.mock.calls[0][0])
    expect(screen.getByText(`confirm flow ${id}`)).toBeInTheDocument()
  })

  it('opens the transaction this one waits on', async () => {
    const { user, onGoTo } = renderAction({ kind: 'goTo', nonce: 3, hint: 'Sign #3 first' })

    await user.click(screen.getByRole('button', { name: 'Go to #3' }))

    expect(onGoTo).toHaveBeenCalled()
    expect(mockSetTxFlow).not.toHaveBeenCalled()
  })

  it('shows the row’s pending state while this browser executes it', () => {
    renderAction({ kind: 'pending' })

    expect(screen.getByText('Pending chip')).toBeInTheDocument()
  })

  it('holds the action while another transaction at the nonce executes', () => {
    renderAction({ kind: 'nonceTaken', nonce: 4 })

    expect(screen.getByRole('button', { name: 'Taken at #4' })).toBeDisabled()
  })

  it('offers nothing for an expired order', () => {
    const { container } = renderAction({ kind: 'expired', hint: 'Expired' })

    expect(container).toBeEmptyDOMElement()
  })
})
