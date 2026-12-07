import { Children } from 'react'
import { act, render, screen } from '@/tests/test-utils'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { TxFlowType } from '@/services/analytics/types'
import ReviewRecipientAllowlist from '../ReviewStep'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { mockActiveAllowlist } from '../../../../public/utils/allowlistPolicies'
import RecipientAllowlistFlow from '..'

jest.mock('@/components/tx-flow/TxFlow', () => ({
  TxFlow: jest.fn(({ children }: { children: React.ReactNode }) => <div data-testid="tx-flow">{children}</div>),
}))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: unknown }) => (
    <div data-testid="safe-scope" data-initial={initial === undefined ? 'none' : 'set'}>
      {children}
    </div>
  ),
}))
jest.mock('../CreateStep', () => ({
  __esModule: true,
  default: ({ onEditAllowlist }: { onEditAllowlist: (policy: ActiveAllowlistPolicy) => void }) => {
    mockEditAllowlist = onEditAllowlist
    return <div data-testid="create-step" />
  },
}))
jest.mock('../EditFlow', () => ({
  EditRecipientAllowlistInScope: ({ policy }: { policy: ActiveAllowlistPolicy }) => (
    <div data-testid="edit-flow" data-policy={policy.id} />
  ),
}))

let mockEditAllowlist: (policy: ActiveAllowlistPolicy) => void

const mockTxFlow = TxFlow as jest.MockedFunction<typeof TxFlow>

describe('RecipientAllowlistFlow', () => {
  beforeEach(() => jest.clearAllMocks())

  it('starts on the Create step with no Safe picked', () => {
    render(<RecipientAllowlistFlow />)

    expect(screen.getByTestId('safe-scope')).toHaveAttribute('data-initial', 'none')
    expect(screen.getByTestId('create-step')).toBeInTheDocument()
  })

  it('reports its steps under its own flow type', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({ eventCategory: TxFlowType.SETUP_SPACE_RECIPIENT_ALLOWLIST })
  })

  it('stores its configuration requests once signed, and is not batchable', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({ onSubmit: expect.any(Function), isBatchable: false })
  })

  it('reviews through the allowlist review step', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0].ReviewTransactionComponent).toBe(ReviewRecipientAllowlist)
  })

  it('should, before the review, pass TxFlow the Create step alone', () => {
    render(<RecipientAllowlistFlow />)

    expect(Children.toArray(mockTxFlow.mock.calls[0][0].children)).toHaveLength(1)
  })

  it('should, when it starts, seed the flow with one empty token card and no rules', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0].initialData).toEqual({
      entries: [{ id: expect.any(String), recipients: [] }],
      rules: [],
    })
  })

  it('should, when the Safe picked has a live allowlist, turn into the edit of that allowlist in the same Safe scope', () => {
    const live = mockActiveAllowlist()
    render(<RecipientAllowlistFlow />)

    act(() => mockEditAllowlist(live))

    expect(screen.getByTestId('edit-flow')).toHaveAttribute('data-policy', live.id)
    expect(screen.queryByTestId('create-step')).not.toBeInTheDocument()
    expect(screen.getByTestId('safe-scope')).toContainElement(screen.getByTestId('edit-flow'))
  })

  it('names the policy in the subtitle', () => {
    render(<RecipientAllowlistFlow />)
    render(<>{mockTxFlow.mock.calls[0][0].subtitle}</>)

    expect(screen.getByText('Allowlist')).toBeInTheDocument()
  })
})
