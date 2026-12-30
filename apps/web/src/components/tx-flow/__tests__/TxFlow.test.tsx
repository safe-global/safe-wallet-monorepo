import type { ReactNode } from 'react'
import type { PropsWithChildren } from 'react'
import { render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import { FEATURES } from '@safe-global/utils/utils/chains'
import * as useChains from '@/hooks/useChains'
import { TxFlow } from '../TxFlow'
import SafeTxProvider from '../SafeTxProvider'
import TxFlowProvider from '../TxFlowProvider'

vi.mock('../SafeTxProvider', () => ({
  default: vi.fn(({ children }: PropsWithChildren) => <>{children}</>),
}))
vi.mock('../TxInfoProvider', () => ({ TxInfoProvider: ({ children }: PropsWithChildren) => <>{children}</> }))
vi.mock('@/features/safe-shield/public/components/SafeShieldProvider', () => ({
  SafeShieldProvider: ({ children }: PropsWithChildren) => <>{children}</>,
}))
vi.mock('@safe-global/views/components/tx-flow/slots/SlotProvider', async () => ({
  ...(await vi.importActual('@safe-global/views/components/tx-flow/slots/SlotProvider')),
  SlotProvider: ({ children }: PropsWithChildren) => <>{children}</>,
}))
vi.mock('../TxFlowProvider', () => ({
  default: vi.fn(({ children }: PropsWithChildren) => <>{children}</>),
}))
vi.mock('../common/TxFlowContent', () => ({
  TxFlowContent: ({ children }: PropsWithChildren) => <>{children}</>,
}))
vi.mock('../useTxStepper', () => ({
  default: () => ({ step: 0, data: undefined, nextStep: vi.fn(), prevStep: vi.fn() }),
}))
vi.mock('@/components/tx/shared/tracking', () => ({ useTrackTimeSpent: () => vi.fn() }))
vi.mock('../FeePayerProvider', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/components/tx-flow/features/TxNote', () => ({
  default: () => <span data-testid="review-section">note</span>,
}))
vi.mock('@/components/tx-flow/features/SignerSelect', () => ({
  default: () => null,
}))
vi.mock('@/components/tx-flow/features/BalanceChanges', () => ({
  default: () => <span data-testid="review-section">balance changes</span>,
}))
vi.mock('@/components/tx-flow/features/FeeCard', () => ({
  default: () => <span data-testid="review-section">fees</span>,
}))
vi.mock('@/components/tx-flow/features/RiskConfirmation', async () => ({
  ...(await vi.importActual('@/components/tx-flow/features/RiskConfirmation')),
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/Batching', async () => ({
  ...(await vi.importActual('@/components/tx-flow/actions/Batching')),
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/ComboSubmit', async () => ({
  ...(await vi.importActual('@/components/tx-flow/actions/ComboSubmit')),
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/Counterfactual', () => ({
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/Execute', async () => ({
  ...(await vi.importActual('@/components/tx-flow/actions/Execute')),
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/ExecuteThroughRole', () => ({
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/Propose', () => ({
  default: () => null,
}))
vi.mock('@/components/tx-flow/actions/Sign', async () => ({
  ...(await vi.importActual('@/components/tx-flow/actions/Sign')),
  default: () => null,
}))
vi.mock('@/components/tx/ReviewTransactionV2', () => ({
  default: ({ children }: PropsWithChildren) => <div data-testid="review-step">{children}</div>,
}))
vi.mock('@/components/tx/ConfirmTxReceipt', () => ({
  ConfirmTxReceipt: () => <div data-testid="confirm-receipt-step" />,
}))
vi.mock('@/components/tx/ExecuteTxStep', () => ({
  ExecuteTxStep: ({ afterSigning }: { afterSigning?: boolean }) => (
    <div data-testid="execute-step" data-after-signing={String(!!afterSigning)} />
  ),
}))

describe('TxFlow', () => {
  const txId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`

  afterEach(() => vi.restoreAllMocks())

  it('passes the queued transaction ID to SafeTxProvider before signing', () => {
    render(<TxFlow txId={txId} />)

    expect(vi.mocked(SafeTxProvider).mock.lastCall?.[0]).toMatchObject({ txId })
  })

  it.each([true, false])('passes isBatchable=%s to the flow provider', (isBatchable) => {
    render(<TxFlow isBatchable={isBatchable} />)

    expect(vi.mocked(TxFlowProvider).mock.lastCall?.[0]).toMatchObject({ isBatchable })
  })

  it.each([
    [false, ['balance changes', 'fees', 'note']],
    [true, ['note', 'balance changes', 'fees']],
  ])('orders the Review step with Workspace notes %s', (isWorkspaceNotes, order) => {
    vi.spyOn(useChains, 'useHasFeature').mockImplementation(
      (feature) => isWorkspaceNotes && feature === FEATURES.WORKSPACE_NOTES,
    )

    render(<TxFlow />)

    expect(screen.getAllByTestId('review-section').map((section) => section.textContent)).toEqual(order)
  })

  it('renders the signing receipt for a new transaction', () => {
    render(<TxFlow />)

    expect(screen.getByTestId('confirm-receipt-step')).toBeInTheDocument()
    expect(screen.queryByTestId('execute-step')).not.toBeInTheDocument()
  })

  it('renders the signing receipt for a queued transaction the wallet can still sign', () => {
    render(<TxFlow txId={txId} isExecutable onlyExecute={false} />)

    expect(screen.getByTestId('confirm-receipt-step')).toBeInTheDocument()
    expect(screen.queryByTestId('execute-step')).not.toBeInTheDocument()
  })

  it('renders the signing receipt for a queued transaction that is not executable yet', () => {
    render(<TxFlow txId={txId} isExecutable={false} onlyExecute />)

    expect(screen.getByTestId('confirm-receipt-step')).toBeInTheDocument()
    expect(screen.queryByTestId('execute-step')).not.toBeInTheDocument()
  })

  it('replaces the signing receipt with the execute step for a fully signed executable queued transaction', () => {
    render(<TxFlow txId={txId} isExecutable onlyExecute />)

    expect(screen.queryByTestId('confirm-receipt-step')).not.toBeInTheDocument()
    expect(screen.getByTestId('execute-step')).toHaveAttribute('data-after-signing', 'false')
  })
})
