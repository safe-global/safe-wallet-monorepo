import { act } from 'react'
import userEvent from '@testing-library/user-event'
import { fireEvent, render, screen, within } from '@/tests/test-utils'
import {
  MOCK_SAFES,
  asActivePolicy,
  mockActivatingPolicy,
  mockActiveSpendingLimit,
  mockMultiSpenderPolicy,
  mockPendingPolicy,
  mockPendingUpdate,
  mockPolicies,
  mockPolygonSpendingLimitPolicy,
  mockProposerPolicy,
  mockUnenforcedPolicy,
} from '../../../../public/utils/policies'
import {
  asAllowlistChangeRow,
  mockActiveAllowlist,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockBlockedSpendingLimit,
  mockExpiredPendingAllowlist,
  mockFailedAllowlist,
  mockPendingAllowlist,
  mockPartiallyBlockedSpendingLimit,
  mockPendingAllowlistUpdate,
  mockProcessingAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import PoliciesTable from '../index'

const mockResolveSafeName = jest.fn()

jest.mock('@/hooks/useAllAddressBooks', () => ({
  useAddressBookItem: () => undefined,
  useSafeNameResolver: () => mockResolveSafeName,
}))

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [{ chainId: '1', shortName: 'eth' }] }),
  useChain: () => undefined,
}))

describe('PoliciesTable', () => {
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: false })
    mockResolveSafeName.mockReturnValue('')
  })

  it('should, when the Safe has a name in the space, show it in the Safe Account column', () => {
    mockResolveSafeName.mockImplementation((address: string) =>
      address === MOCK_SAFES.treasury.address ? 'Treasury' : '',
    )

    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} />)

    expect(within(screen.getByTestId('policy-cell-applies-to')).getByText('Treasury')).toBeInTheDocument()
  })

  it('should, when given policies, render the columns the design specifies', () => {
    render(<PoliciesTable policies={mockPolicies()} />)

    expect(screen.getByRole('columnheader', { name: 'RULE' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'SAFE ACCOUNT' })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'RULE',
      'SAFE ACCOUNT',
      'PROPOSER / TOKENS',
      'NETWORK',
      'STATUS',
      '',
    ])
  })

  it('should, when given a proposer policy, show the proposer without its grant label in the proposer / tokens column', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} />)

    const cell = screen.getByTestId('policy-cell-proposer-tokens')

    expect(within(cell).queryByText('Bob')).not.toBeInTheDocument()
    expect(within(cell).queryByTestId('policy-tokens')).not.toBeInTheDocument()
  })

  it('should, when given a spending limit, show its tokens in the proposer / tokens column', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockMultiSpenderPolicy())]} />)

    expect(within(screen.getByTestId('policy-cell-proposer-tokens')).getByTestId('policy-tokens')).toBeInTheDocument()
  })

  it('should, when the search hit a spender name, show that name under the tokens', () => {
    const policy = asActivePolicy(mockMultiSpenderPolicy())

    render(<PoliciesTable policies={[policy]} matchedSpenderNames={new Map([[policy.id, 'Act1']])} />)

    expect(screen.getByTestId('policy-matched-spender')).toHaveTextContent('Spender: Act1')
  })

  it('should, when the search did not hit a spender name, show no spender line', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockMultiSpenderPolicy())]} matchedSpenderNames={new Map()} />)

    expect(screen.queryByTestId('policy-matched-spender')).not.toBeInTheDocument()
  })

  it('should, when a spending limit holds three spenders, render one row rather than three', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockMultiSpenderPolicy())]} />)

    expect(screen.getAllByTestId('policy-cell-rule')).toHaveLength(1)
  })

  it('should, when given a spending limit, derive its rule label and summary from the policy', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockMultiSpenderPolicy())]} />)

    const cell = screen.getByTestId('policy-cell-rule')

    expect(within(cell).getByText('Spending limit')).toBeInTheDocument()
    expect(within(cell).getByText('3 spenders · 4 limits')).toBeInTheDocument()
  })

  it('should, when given several policies, render a row for each one', () => {
    render(<PoliciesTable policies={mockPolicies()} />)

    expect(screen.getAllByTestId('policy-cell-rule')).toHaveLength(6)
  })

  it('should, when the same Safe has the policy on two chains, render one row per chain', () => {
    render(
      <PoliciesTable
        policies={[asActivePolicy(mockMultiSpenderPolicy()), asActivePolicy(mockPolygonSpendingLimitPolicy())]}
      />,
    )

    expect(screen.getAllByTestId('policy-cell-rule')).toHaveLength(2)
    expect(screen.getAllByTestId('policy-cell-network')).toHaveLength(2)
  })

  it('should, when a policy module is present but not enabled, render it as not enforced', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockUnenforcedPolicy())]} />)

    expect(screen.getByTestId('policy-status-unenforced')).toHaveTextContent('Not enforced')
    expect(screen.queryByTestId('policy-status-active')).not.toBeInTheDocument()
  })

  it('should, when a policy is awaiting execution, render it as pending', () => {
    render(<PoliciesTable policies={[mockPendingPolicy()]} />)

    expect(screen.getByTestId('policy-status-pending')).toHaveTextContent('Pending')
  })

  it('should, when hovering a pending status, say how many signatures are in', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime.bind(jest) })
    render(<PoliciesTable policies={[mockPendingPolicy()]} />)

    await user.hover(screen.getByTestId('policy-status-pending'))
    act(() => jest.runOnlyPendingTimers())

    expect(screen.getByTestId('policy-status-detail')).toHaveTextContent('1 of 2 signatures')
  })

  it('should, when the recipient allowlist blocks every token of a spending limit, show it as blocked and name them', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime.bind(jest) })
    render(<PoliciesTable policies={[mockBlockedSpendingLimit()]} />)

    await user.hover(screen.getByTestId('policy-status-blocked'))
    act(() => jest.runOnlyPendingTimers())

    expect(screen.getByTestId('policy-status-blocked')).toHaveTextContent('Blocked')
    expect(screen.getByTestId('policy-status-detail')).toHaveTextContent(
      'The recipient allowlist blocks every token of this spending limit: UNKNOWN.',
    )
  })

  it('should, when the recipient allowlist blocks some tokens of a spending limit, show it as partially blocked', () => {
    render(<PoliciesTable policies={[mockPartiallyBlockedSpendingLimit()]} />)

    expect(screen.getByTestId('policy-status-partially-blocked')).toHaveTextContent('Partially blocked')
    expect(screen.queryByTestId('policy-status-active')).not.toBeInTheDocument()
  })

  it('should, when an allowlist edit waits out the delay, show edit and in delay and say from when it can be applied', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime.bind(jest) })
    render(<PoliciesTable policies={[mockAllowlistChangePending()]} />)

    await user.hover(screen.getByTestId('policy-status-edit-in-delay'))
    act(() => jest.runOnlyPendingTimers())

    expect(within(screen.getByTestId('policy-cell-rule')).getByTestId(/^policy-change-/)).toHaveTextContent('Edit')
    expect(screen.getByTestId('policy-status-edit-in-delay')).toHaveTextContent('In delay')
    expect(screen.getByTestId('policy-status-detail')).toHaveTextContent(
      /^Can be applied in (1 day|23 hours 5[7-9] minutes), from .+ UTC\. Expires on .+ UTC\.$/,
    )
  })

  it('should, when an allowlist edit waits for signatures, show edit and pending with the signatures it has', async () => {
    jest.useFakeTimers()
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime.bind(jest) })
    render(<PoliciesTable policies={[mockPendingAllowlistUpdate()]} />)

    await user.hover(screen.getByTestId('policy-status-edit-pending'))
    act(() => jest.runOnlyPendingTimers())

    expect(within(screen.getByTestId('policy-cell-rule')).getByTestId(/^policy-change-/)).toHaveTextContent('Edit')
    expect(screen.getByTestId('policy-status-edit-pending')).toHaveTextContent('Pending · 1/2')
    expect(screen.getByTestId('policy-status-detail')).toHaveTextContent('Waiting for signatures: 1 of 2.')
  })

  it('should, when an allowlist setup failed, show it as failed', () => {
    render(<PoliciesTable policies={[mockFailedAllowlist()]} />)

    expect(screen.getByTestId('policy-status-failed')).toHaveTextContent('Failed')
  })

  it('should, when an allowlist setup executed and CGW does not serve it yet, show setup and processing', () => {
    render(<PoliciesTable policies={[mockProcessingAllowlist({ appliesOnExecution: true })]} />)

    expect(within(screen.getByTestId('policy-cell-rule')).getByTestId(/^policy-change-/)).toHaveTextContent('Setup')
    expect(screen.getByTestId('policy-status-processing')).toHaveTextContent('Processing')
  })

  it('should, when the signing window of a queued allowlist edit closed, show edit and expired', () => {
    render(<PoliciesTable policies={[mockExpiredPendingAllowlist()]} />)

    expect(within(screen.getByTestId('policy-cell-rule')).getByTestId(/^policy-change-/)).toHaveTextContent('Edit')
    expect(screen.getByTestId('policy-status-edit-expired')).toHaveTextContent('Expired')
  })

  it('should, when the policy is an allowlist, show its name without a recipient count, and its tokens', () => {
    render(<PoliciesTable policies={[mockActiveAllowlist()]} />)

    const rule = screen.getByTestId('policy-cell-rule')
    expect(rule).toHaveTextContent(/^Allowlist$/)
    expect(screen.getByTestId('policy-tokens')).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-active')).toBeInTheDocument()
  })

  it('should, when an allowlist is in no change, show no change tag beside its name', () => {
    render(<PoliciesTable policies={[mockActiveAllowlist()]} />)

    expect(within(screen.getByTestId('policy-cell-rule')).queryByTestId(/^policy-change-/)).not.toBeInTheDocument()
    expect(screen.getByTestId('policy-status-active')).toHaveTextContent('Active')
  })

  it('should, when the policy is not an allowlist, show no change tag beside its name', () => {
    render(<PoliciesTable policies={[mockPendingPolicy()]} />)

    expect(within(screen.getByTestId('policy-cell-rule')).queryByTestId(/^policy-change-/)).not.toBeInTheDocument()
    expect(screen.getByTestId('policy-status-pending')).toHaveTextContent('Pending')
  })

  it('should, when an allowlist is in a change, tag the change beside its name', () => {
    render(<PoliciesTable policies={[mockPendingAllowlistUpdate()]} />)

    const rule = screen.getByTestId('policy-cell-rule')
    expect(rule).toHaveTextContent(/^AllowlistEdit$/)
    expect(within(rule).getByTestId('policy-change-edit')).toHaveTextContent('Edit')
  })

  it('should, when the apply of an allowlist removal has every signature, tag removal beside its name and show apply ready to execute as its status', () => {
    render(
      <PoliciesTable
        policies={[mockPendingAllowlist({ operation: 'remove', step: 'apply', confirmationsSubmitted: 2 })]}
      />,
    )

    expect(within(screen.getByTestId('policy-cell-rule')).getByTestId(/^policy-change-/)).toHaveTextContent('Removal')
    expect(screen.getByTestId('policy-cell-status')).toHaveTextContent('Apply ready to execute')
  })

  it('should, when an executed change is not yet indexed, show it as activating', () => {
    render(<PoliciesTable policies={[mockActivatingPolicy()]} />)

    expect(screen.getByTestId('policy-status-activating')).toHaveTextContent('Activating')
  })

  it('should, when a change is queued for an active policy, keep the active row beside the pending one', () => {
    render(<PoliciesTable policies={[mockActiveSpendingLimit(), mockPendingUpdate()]} />)

    expect(screen.getByTestId('policy-status-active')).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-pending')).toBeInTheDocument()
  })

  it('should, when the policy is a proposer grant, render no token icons', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} />)

    expect(screen.queryByTestId('policy-tokens')).not.toBeInTheDocument()
  })

  it('should, when the policy is a spending limit, render its token icons', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockMultiSpenderPolicy())]} />)

    expect(screen.getByTestId('policy-tokens')).toBeInTheDocument()
  })

  it('should, when a row is clicked, report the policy it belongs to', () => {
    const onSelect = jest.fn()
    const policy = asActivePolicy(mockProposerPolicy())

    render(<PoliciesTable policies={[policy]} onSelect={onSelect} />)
    fireEvent.click(screen.getByTestId('policy-cell-rule'))

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(policy)
  })

  it('should, when the open button is used, report the policy it belongs to once', () => {
    const onSelect = jest.fn()
    const policy = asActivePolicy(mockProposerPolicy())

    render(<PoliciesTable policies={[policy]} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'Open Proposer for 0x8675...a19b' }))

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(policy)
  })

  it('should, when rows are selectable, name each open button after its rule and Safe', () => {
    render(
      <PoliciesTable
        policies={[asActivePolicy(mockProposerPolicy()), asActivePolicy(mockMultiSpenderPolicy())]}
        onSelect={jest.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Open Proposer for 0x8675...a19b' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Spending limit for 0x8675...a19b' })).toBeInTheDocument()
  })

  it('should, when an edit changes an active allowlist, show the rules in force and the edit on two rows, each opened by its own button', () => {
    const active = mockActiveAllowlist()
    const edit = asAllowlistChangeRow(active, mockPendingAllowlistUpdate())
    const onSelect = jest.fn()
    render(<PoliciesTable policies={[active, edit]} onSelect={onSelect} />)

    const [activeRule, editRule] = screen.getAllByTestId('policy-cell-rule')
    const [activeStatus, editStatus] = screen.getAllByTestId('policy-cell-status')
    expect(activeRule).toHaveTextContent(/^Allowlist$/)
    expect(activeStatus).toHaveTextContent('Active')
    expect(within(editRule).getByTestId('policy-change-edit')).toHaveTextContent('Edit')
    expect(editStatus).toHaveTextContent('Pending · 1/2')

    fireEvent.click(screen.getByRole('button', { name: 'Open Allowlist edit for 0x8675...a19b' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open Allowlist for 0x8675...a19b' }))

    expect(onSelect.mock.calls).toEqual([[edit], [active]])
  })

  it('should, when a removal changes an active allowlist, show on its row that it removes everything', () => {
    const active = mockActiveAllowlist()
    const removal = asAllowlistChangeRow(active, mockAllowlistRemovalScheduled())
    render(<PoliciesTable policies={[active, removal]} />)

    const [activeTokens, removalTokens] = screen.getAllByTestId('policy-tokens')

    expect(activeTokens).not.toHaveTextContent('Removes everything')
    expect(removalTokens).toHaveTextContent('Removes everything')
  })

  it('should, when rows are selectable, keep them table rows rather than buttons', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} onSelect={jest.fn()} />)

    expect(screen.getAllByRole('row')[1]).not.toHaveAttribute('role', 'button')
  })

  it('should, when no select handler is given, render no open button', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} />)

    expect(screen.queryByTestId('policy-open-button')).not.toBeInTheDocument()
  })

  it.each([
    ['proposer', asActivePolicy(mockProposerPolicy())],
    ['spending limit', asActivePolicy(mockMultiSpenderPolicy())],
  ])("should, for a %s policy, link the Safe name to the Safe's settings page", (_, policy) => {
    mockResolveSafeName.mockReturnValue('Treasury')

    render(<PoliciesTable policies={[policy]} />)

    expect(
      within(screen.getByTestId('policy-cell-applies-to')).getByRole('link', { name: 'Treasury' }),
    ).toHaveAttribute('href', `/settings/setup?safe=eth%3A${MOCK_SAFES.treasury.address}`)
  })

  it('should, when the Safe has no name, link its address instead', () => {
    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} />)

    expect(within(screen.getByTestId('policy-cell-applies-to')).getByRole('link', { name: /0x8675/ })).toHaveAttribute(
      'href',
      `/settings/setup?safe=eth%3A${MOCK_SAFES.treasury.address}`,
    )
  })

  it('should, when the Safe link is clicked, not open the policy', () => {
    mockResolveSafeName.mockReturnValue('Treasury')
    const onSelect = jest.fn()

    render(<PoliciesTable policies={[asActivePolicy(mockProposerPolicy())]} onSelect={onSelect} />)
    fireEvent.click(within(screen.getByTestId('policy-cell-applies-to')).getByRole('link', { name: 'Treasury' }))

    expect(onSelect).not.toHaveBeenCalled()
  })

  it("should, when the Safe's chain is unknown, not link the Safe", () => {
    mockResolveSafeName.mockReturnValue('Treasury')

    render(<PoliciesTable policies={[asActivePolicy(mockPolygonSpendingLimitPolicy())]} />)

    expect(within(screen.getByTestId('policy-cell-applies-to')).queryByRole('link')).not.toBeInTheDocument()
  })
})
