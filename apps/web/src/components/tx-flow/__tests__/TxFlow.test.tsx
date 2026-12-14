import type { ReactNode } from 'react'
import type { PropsWithChildren } from 'react'
import { render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import { FEATURES } from '@safe-global/utils/utils/chains'
import * as useChains from '@/hooks/useChains'
import { TxFlow } from '../TxFlow'
import SafeTxProvider from '../SafeTxProvider'
import TxFlowProvider from '../TxFlowProvider'

jest.mock('../SafeTxProvider', () => ({
  __esModule: true,
  default: jest.fn(({ children }: PropsWithChildren) => <>{children}</>),
}))
jest.mock('../TxInfoProvider', () => ({ TxInfoProvider: ({ children }: PropsWithChildren) => <>{children}</> }))
jest.mock('@/features/safe-shield/public/components/SafeShieldProvider', () => ({
  SafeShieldProvider: ({ children }: PropsWithChildren) => <>{children}</>,
}))
jest.mock('@safe-global/views/components/tx-flow/slots/SlotProvider', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/slots/SlotProvider'),
  SlotProvider: ({ children }: PropsWithChildren) => <>{children}</>,
}))
jest.mock('../TxFlowProvider', () => ({
  __esModule: true,
  default: jest.fn(({ children }: PropsWithChildren) => <>{children}</>),
}))
jest.mock('../common/TxFlowContent', () => ({
  TxFlowContent: ({ children }: PropsWithChildren) => <>{children}</>,
}))
jest.mock('../useTxStepper', () => ({
  __esModule: true,
  default: () => ({ step: 0, data: undefined, nextStep: jest.fn(), prevStep: jest.fn() }),
}))
jest.mock('@/components/tx/shared/tracking', () => ({ useTrackTimeSpent: () => jest.fn() }))
jest.mock('../FeePayerProvider', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('@/components/tx-flow/features/TxNote', () => ({
  __esModule: true,
  default: () => <span data-testid="review-section">note</span>,
}))
jest.mock('@/components/tx-flow/features/SignerSelect', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/features/BalanceChanges', () => ({
  __esModule: true,
  default: () => <span data-testid="review-section">balance changes</span>,
}))
jest.mock('@/components/tx-flow/features/FeeCard', () => ({
  __esModule: true,
  default: () => <span data-testid="review-section">fees</span>,
}))
jest.mock('@/components/tx-flow/features/RiskConfirmation', () => ({
  ...jest.requireActual('@/components/tx-flow/features/RiskConfirmation'),
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/Batching', () => ({
  ...jest.requireActual('@/components/tx-flow/actions/Batching'),
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/ComboSubmit', () => ({
  ...jest.requireActual('@/components/tx-flow/actions/ComboSubmit'),
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/Counterfactual', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/Execute', () => ({
  ...jest.requireActual('@/components/tx-flow/actions/Execute'),
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/ExecuteThroughRole', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/Propose', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx-flow/actions/Sign', () => ({
  ...jest.requireActual('@/components/tx-flow/actions/Sign'),
  __esModule: true,
  default: () => null,
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: PropsWithChildren) => <div data-testid="review-step">{children}</div>,
}))
jest.mock('@/components/tx/ConfirmTxReceipt', () => ({
  ConfirmTxReceipt: () => <div data-testid="confirm-receipt-step" />,
}))
jest.mock('@/components/tx/ExecuteTxStep', () => ({
  ExecuteTxStep: ({ afterSigning }: { afterSigning?: boolean }) => (
    <div data-testid="execute-step" data-after-signing={String(!!afterSigning)} />
  ),
}))

describe('TxFlow', () => {
  const txId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`

  afterEach(() => jest.restoreAllMocks())

  it('passes the queued transaction ID to SafeTxProvider before signing', () => {
    render(<TxFlow txId={txId} />)

    expect(jest.mocked(SafeTxProvider).mock.lastCall?.[0]).toMatchObject({ txId })
  })

  it.each([true, false])('passes isBatchable=%s to the flow provider', (isBatchable) => {
    render(<TxFlow isBatchable={isBatchable} />)

    expect(jest.mocked(TxFlowProvider).mock.lastCall?.[0]).toMatchObject({ isBatchable })
  })

  it.each([
    [false, ['balance changes', 'fees', 'note']],
    [true, ['note', 'balance changes', 'fees']],
  ])('orders the Review step with Workspace notes %s', (isWorkspaceNotes, order) => {
    jest
      .spyOn(useChains, 'useHasFeature')
      .mockImplementation((feature) => isWorkspaceNotes && feature === FEATURES.WORKSPACE_NOTES)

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
