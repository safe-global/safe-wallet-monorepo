import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { chainBuilder } from '@/tests/builders/chains'
import { render, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { MOCK_ADDRESSES, MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  mockActiveAllowlist,
  mockActivatingAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
  mockAllowlistPolicy,
  mockAllowlistRemovalScheduled,
  mockExpiredPendingAllowlist,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
  mockPartlyEnabledAllowlist,
  mockReadyToApplyAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistEdit,
  mockPendingAllowlistRemoval,
  mockPendingAllowlistUpdate,
  mockProcessingAllowlist,
  mockUnenforcedAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import type { AllowlistScheduledChange } from '@safe-global/views/features/spaces/components/Policies/types'
import { NOT_COVERED_LINE } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { asActivePolicy } from '../../../../public/utils/policies'
import type { AllowlistDrawerPolicy } from '../resolveState'
import AllowlistDrawer from '../AllowlistDrawer'

jest.mock('@/components/common/ChainIndicator', () => {
  const Mock = ({ chainId }: { chainId: string }) => <img data-testid="chain-logo-img" alt={`chain-${chainId}`} />
  Mock.displayName = 'ChainIndicator'
  return { __esModule: true, default: Mock }
})

const mockGuardDelay = jest.fn()

jest.mock('@/features/policy-guard/public/hooks/usePolicyGuardDelay', () => ({
  usePolicyGuardDelay: (...args: unknown[]) => mockGuardDelay(...args),
}))

const mockReviewTransaction = jest.fn()
const mockEdit = jest.fn()

const mockAllowlistPolicyWithChange = (scheduledChange: AllowlistScheduledChange) =>
  asActivePolicy(mockAllowlistPolicy({ scheduledChange }))

const SHARED = {
  open: true,
  onClose: jest.fn(),
  safe: { address: '0x8675B754342754A30A2AeF474D114d8460bca19b', name: 'Treasury' },
  overview: { lastUpdated: 'Oct 12, 2026', enforcedBy: 'Safe policy contract' },
  onConnectWallet: jest.fn(),
}

const setup = (policy: AllowlistDrawerPolicy, viewer: Viewer = MOCK_VIEWERS.signer) =>
  policy.status !== 'active'
    ? renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={policy}
          viewer={viewer}
          transactionLink="https://app.safe.global/transactions/tx?id=0x4b7e"
          onReviewTransaction={mockReviewTransaction}
        />,
      )
    : renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={policy}
          viewer={viewer}
          names={{ [MOCK_ADDRESSES.alice]: 'Alice Contractor' }}
          onEdit={mockEdit}
          onRemove={jest.fn()}
          onRemoveGuard={jest.fn()}
        />,
      )

describe('AllowlistDrawer', () => {
  beforeEach(() => mockGuardDelay.mockReturnValue(POLICY_GUARD_DELAY_SECONDS))

  it('should, when the allowlist is active, show one island per token with the recipients of that token', () => {
    setup(mockActiveAllowlist())

    const islands = screen.getAllByTestId('allowlist-token-island')

    expect(islands.map((island) => within(island).getByTestId('allowlist-token-symbol').textContent)).toEqual([
      'USDC',
      'USDT',
    ])
    expect(islands.map((island) => within(island).getAllByTestId('allowlist-recipient').length)).toEqual([3, 2])
  })

  it('should show each recipient with its address book name, its address and a copy button', () => {
    setup(mockActiveAllowlist())

    const [alice] = within(screen.getAllByTestId('allowlist-token-island')[0]).getAllByTestId('allowlist-recipient')

    expect(alice).toHaveTextContent('Alice Contractor')
    expect(alice).toHaveTextContent(shortenAddress(MOCK_ADDRESSES.alice))
    expect(within(alice).getByTestId('copy-btn-icon')).toBeInTheDocument()
  })

  it('should find a recipient name whatever the casing of the address book key', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        names={{ [MOCK_ADDRESSES.alice.toLowerCase()]: 'Alice Contractor' }}
      />,
    )

    expect(screen.getAllByText('Alice Contractor')).toHaveLength(2)
  })

  it('should, when the native asset has several recipients, show it as one island holding all of them', () => {
    const eth = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }
    const policy = mockAllowlistPolicy({
      data: {
        entries: [
          {
            token: eth,
            recipients: [
              { account: MOCK_ADDRESSES.alice, permission: 'ALWAYS' },
              { account: MOCK_ADDRESSES.bob, permission: 'ALWAYS' },
            ],
          },
        ],
      },
    })

    setup(asActivePolicy(policy))

    const [island, ...others] = screen.getAllByTestId('allowlist-token-island')
    expect(others).toHaveLength(0)
    expect(within(island).getByTestId('allowlist-token-symbol')).toHaveTextContent('ETH')
    expect(within(island).getAllByTestId('allowlist-recipient')).toHaveLength(2)
  })

  it('should, when the row of a change stands beside the rules in force, disable Edit and say why', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        onEdit={mockEdit}
        onRemove={jest.fn()}
        isChangeInProgress
      />,
    )

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    expect(
      screen.getByText("A change to this allowlist is in progress. Wait until it's done to make another."),
    ).toBeInTheDocument()
  })

  it('should offer a signer Edit above Remove, when the allowlist is active', async () => {
    const { user } = setup(mockActiveAllowlist())

    const edit = screen.getByRole('button', { name: 'Edit' })
    const remove = screen.getByRole('button', { name: 'Remove' })
    expect(edit).toBeEnabled()
    expect(remove).toBeEnabled()
    expect(edit.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Pending signatures')).not.toBeInTheDocument()

    await user.click(edit)

    expect(mockEdit).toHaveBeenCalledTimes(1)
  })

  it('should disable Edit, when no edit flow is passed in', () => {
    render(
      <AllowlistDrawer {...SHARED} policy={mockActiveAllowlist()} viewer={MOCK_VIEWERS.signer} onRemove={jest.fn()} />,
    )

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled()
  })

  it('should, when the plan of the Workspace does not include policies, disable Edit and Remove and ask for the upgrade once', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        onEdit={jest.fn()}
        onRemove={jest.fn()}
        isLocked
      />,
    )

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
    expect(screen.getByText('Upgrade to Business to edit or remove the recipient allowlist.')).toBeInTheDocument()
  })

  it.each([
    ['scheduled', mockAllowlistChangePending()],
    ['activating', mockActivatingAllowlist()],
    ['ready to apply', mockReadyToApplyAllowlist()],
    ['expired request', mockExpiredRequestAllowlist()],
    ['awaiting guard removal', mockAllowlistAwaitingGuardRemoval()],
    ['unenforced', mockUnenforcedAllowlist()],
    ['partly enabled', mockPartlyEnabledAllowlist('module')],
    ['pending', mockPendingAllowlist()],
  ])('should offer no Edit, when the allowlist is %s', (_, policy) => {
    setup(policy)

    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('shows the pending banner, the signature count and the review action while awaiting signatures', async () => {
    const { user } = setup(mockPendingAllowlist())

    expect(screen.getByText('The allowlist is not active as the transaction is not yet executed.')).toBeInTheDocument()
    expect(screen.getByText('Pending signatures')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    expect(mockReviewTransaction).toHaveBeenCalledTimes(1)
  })

  it('should, when the allowlist is active, show only the active tag at the top', () => {
    setup(mockActiveAllowlist())

    expect(screen.getByTestId('allowlist-status-tags')).toHaveTextContent(/^Active$/)
  })

  it('should, when a setup has every signature, show the setup and ready to execute tags at the top', () => {
    setup(mockPendingAllowlist({ appliesOnExecution: true, confirmationsSubmitted: 2, confirmationsRequired: 2 }))

    expect(screen.getByTestId('policy-change-setup')).toHaveTextContent('Setup')
    expect(screen.getByTestId('policy-status-setup-ready-to-execute')).toHaveTextContent('Ready to execute')
  })

  it('should, when a fully signed transaction waits for a lower nonce, link to the queue and disable Review transaction', async () => {
    const policy = mockPendingAllowlist({ step: 'apply', operation: 'update', confirmationsSubmitted: 2 })
    const chain = chainBuilder().with({ chainId: policy.safe.chainId }).build()
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains`, () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [chain] }),
      ),
    )

    render(
      <AllowlistDrawer
        {...SHARED}
        policy={policy}
        viewer={MOCK_VIEWERS.signer}
        onReviewTransaction={jest.fn()}
        isBehindLowerNonce
      />,
    )

    expect(
      screen.getByText('First execute the transactions with a lower nonce in the queue of Treasury.'),
    ).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Open queue' })).toHaveAttribute(
      'href',
      `/transactions/queue?safe=${encodeURIComponent(`${chain.shortName}:${policy.safe.address}`)}`,
    )
    expect(screen.getByText('Transactions with a lower nonce must be executed first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
    expect(screen.getByTestId('policy-status-edit-apply-ready-to-execute')).toHaveTextContent('Apply ready to execute')
  })

  it('should, while the Safe nonce loads, disable Review transaction, say the queue is being checked and not tell to execute', async () => {
    const policy = mockPendingAllowlist({ step: 'apply', operation: 'update', confirmationsSubmitted: 2 })
    const chain = chainBuilder().with({ chainId: policy.safe.chainId }).build()
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains`, () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [chain] }),
      ),
    )

    render(
      <AllowlistDrawer
        {...SHARED}
        policy={policy}
        viewer={MOCK_VIEWERS.signer}
        onReviewTransaction={jest.fn()}
        isBehindLowerNonce="loading"
      />,
    )

    expect(await screen.findByRole('link', { name: 'Treasury' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open queue' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent("Checking the Safe's queue…")
    expect(screen.queryByText(/^Execute the transaction/)).not.toBeInTheDocument()
  })

  it('should, when the Safe nonce fails to load, disable Review transaction and say to reload', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPendingAllowlist({ step: 'apply', operation: 'update', confirmationsSubmitted: 2 })}
        viewer={MOCK_VIEWERS.signer}
        onReviewTransaction={jest.fn()}
        isBehindLowerNonce="failed"
      />,
    )

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't check the Safe's queue. Reload to try again.")
    expect(screen.queryByText(/^Execute the transaction/)).not.toBeInTheDocument()
  })

  it('should, when a fully signed transaction is next in the queue, let the viewer review it to execute', async () => {
    const onReviewTransaction = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPendingAllowlist({ step: 'apply', operation: 'update', confirmationsSubmitted: 2 })}
        viewer={MOCK_VIEWERS.signer}
        onReviewTransaction={onReviewTransaction}
        isBehindLowerNonce={false}
      />,
    )

    expect(screen.getByText('Execute the transaction to apply the change.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open queue' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    expect(onReviewTransaction).toHaveBeenCalledTimes(1)
  })

  it('asks a viewer without a wallet to connect one', async () => {
    const onConnectWallet = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.disconnected}
        onConnectWallet={onConnectWallet}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Connect wallet' }))

    expect(onConnectWallet).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Connect a signer or proposer wallet to edit.')).toBeInTheDocument()
  })

  it('should offer only a disabled Edit and say why, when the wallet is neither a signer nor a proposer', () => {
    setup(mockActiveAllowlist(), MOCK_VIEWERS.nonSigner)

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    expect(
      screen.getByText('Only signers and proposers of this Safe account can edit this allowlist.'),
    ).toBeInTheDocument()
  })

  it('should, when the wallet is a proposer, offer Edit and Remove and start the edit', async () => {
    const onEdit = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.proposer}
        onEdit={onEdit}
        onRemove={jest.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('should, when it is not known yet whether the wallet is a proposer, disable Edit without saying why', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={{ ...MOCK_VIEWERS.nonSigner, isProposer: undefined }}
        onEdit={jest.fn()}
        onRemove={jest.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.queryByText(/Only signers/)).not.toBeInTheDocument()
  })

  it('disables Review transaction until the transaction link has loaded', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockPendingAllowlist()} viewer={MOCK_VIEWERS.signer} />)

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it('offers the transaction link to a signer who has already signed', () => {
    setup(mockPendingAllowlist(), MOCK_VIEWERS.signerWhoSigned)

    expect(screen.getByRole('button', { name: 'Copy transaction link' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })

  it('renders no footer when the transaction link is not known yet', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockPendingAllowlist()} viewer={MOCK_VIEWERS.signerWhoSigned} />)

    expect(screen.queryByRole('button', { name: 'Copy transaction link' })).not.toBeInTheDocument()
  })

  it('should, while a removal is pending, mark every token and recipient of the rules in force as removed', () => {
    setup(mockPendingAllowlistRemoval())

    expect(screen.getByText('This allowlist is still active until the removal is executed.')).toBeInTheDocument()
    expect(screen.getAllByTestId('allowlist-token-island')).toHaveLength(2)
    expect(screen.getAllByText('Removed')).toHaveLength(7)
  })

  it('should strike through each recipient and token, when a removal is pending', () => {
    setup(mockPendingAllowlistRemoval())

    const [island] = screen.getAllByTestId('allowlist-token-island')
    const [recipient] = within(island).getAllByTestId('allowlist-recipient')

    expect(within(island).getByTestId('allowlist-token-symbol')).toHaveClass('line-through')
    expect(recipient.querySelector('.line-through')).toBeInTheDocument()
  })

  it('keeps the current recipients unmarked while an update is pending', () => {
    setup(mockPendingAllowlistUpdate())

    expect(screen.getByText('The current recipients still apply until the change is executed.')).toBeInTheDocument()
    expect(screen.queryByText('Removed')).not.toBeInTheDocument()
  })

  it('should, when an edit is pending, show the tokens it keeps and adds, then the token it removes', () => {
    setup(mockPendingAllowlistEdit())

    const islands = screen.getAllByTestId('allowlist-token-island')

    expect(islands.map((island) => within(island).getByTestId('allowlist-token-symbol').textContent)).toEqual([
      'USDC',
      'UNKNOWN',
      'USDT',
    ])
    expect(
      islands.map(
        (island) => within(within(island).getByTestId('allowlist-token')).queryByText(/^(Added|Removed)$/)?.textContent,
      ),
    ).toEqual([undefined, 'Added', 'Removed'])
    expect(within(islands[2]).getByTestId('allowlist-token-symbol')).toHaveClass('line-through')
  })

  it('should, when an edit is pending, mark in its island each recipient a token gains or loses', () => {
    setup(mockPendingAllowlistEdit())

    const [usdc] = screen.getAllByTestId('allowlist-token-island')
    const recipients = within(usdc).getAllByTestId('allowlist-recipient')

    expect(recipients.map((row) => within(row).queryByText(/^(Added|Removed)$/)?.textContent ?? null)).toEqual([
      null,
      null,
      'Added',
      'Removed',
    ])
    expect(recipients[3].querySelector('.line-through')).toBeInTheDocument()
    expect(recipients[2].querySelector('.line-through')).not.toBeInTheDocument()
  })

  it('should mark no recipient or token, when the allowlist is active', () => {
    setup(mockActiveAllowlist())

    expect(screen.queryByText('Added')).not.toBeInTheDocument()
    expect(screen.queryByText('Removed')).not.toBeInTheDocument()
  })

  it('should say the delay of the installed guard, when it differs from the configured one', () => {
    mockGuardDelay.mockReturnValue(600)

    render(<AllowlistDrawer {...SHARED} policy={mockProcessingAllowlist()} viewer={MOCK_VIEWERS.signer} />)

    expect(
      screen.getByText('After 10 minutes, a second transaction needs to be executed to activate the allowlist.'),
    ).toBeInTheDocument()
  })

  it('says an executed transaction applies after the delay, shows its change as processing and offers no action', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockProcessingAllowlist()} viewer={MOCK_VIEWERS.signer} />)

    expect(screen.getByText('The transaction was executed.')).toBeInTheDocument()
    expect(
      screen.getByText('After 1 minute, a second transaction needs to be executed to activate the allowlist.'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('policy-change-edit')).toHaveTextContent('Edit')
    expect(screen.getByTestId('policy-status-processing')).toHaveTextContent('Processing')
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })

  it("should, when a guard removal waits for signatures, say the Safe account can't send anything until it executes", () => {
    setup(mockPendingAllowlist({ operation: 'remove', step: 'remove-guard', data: { entries: [] } }))

    expect(screen.getByText("This Safe account can't send anything until the guard is removed.")).toBeInTheDocument()
    expect(screen.getByTestId('policy-change-guard-removal')).toHaveTextContent('Guard removal')
    expect(screen.getByTestId('policy-status-guard-removal-pending')).toHaveTextContent('Pending · 1/2')
    expect(screen.getByText('Pending signatures')).toBeInTheDocument()
  })

  it('reports a failed transaction in red and marks the policy as failed', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockFailedAllowlist()} viewer={MOCK_VIEWERS.signer} />)

    expect(screen.getByRole('alert')).toHaveTextContent('The transaction failed and can no longer be executed.')
    expect(screen.getByText('Close this panel to see the current policies.')).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-failed')).toHaveTextContent('Failed')
    expect(screen.queryByText('Pending signatures')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })

  it.each([
    ['replaced', 'Another transaction used this nonce, so this one can no longer be executed.'],
    ['deleted', 'The transaction was deleted.'],
  ] as const)('reports a %s transaction in red and marks the policy as failed', (reason, title) => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockFailedAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        failureReason={reason}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(title)
    expect(screen.getByText('Close this panel to see the current policies.')).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-failed')).toHaveTextContent('Failed')
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })

  it('should, when the signing window closed, close the transaction with the expired tags and no action', () => {
    setup(mockExpiredPendingAllowlist())

    expect(screen.getByText('Transaction expired')).toBeInTheDocument()
    expect(screen.getByText('It can no longer be signed. Set up the allowlist again to retry.')).toBeInTheDocument()
    expect(screen.queryByText('Pending signatures')).not.toBeInTheDocument()
    expect(screen.getByTestId('policy-status-edit-expired')).toHaveTextContent('Expired')
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })

  it('keeps the removed badges once a removal has executed', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockProcessingAllowlist({ operation: 'remove', data: mockPendingAllowlistRemoval().data })}
        viewer={MOCK_VIEWERS.signer}
      />,
    )

    expect(
      screen.getByText('After 1 minute, a second transaction needs to be executed to remove the allowlist.'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Removed')).toHaveLength(7)
  })

  describe('after the request executed', () => {
    const NOW = Date.UTC(2026, 9, 27, 12)
    const HOUR = 3_600
    const at = (hoursFromNow: number) => NOW / 1_000 + hoursFromNow * HOUR
    const change = (operation: AllowlistScheduledChange['operation'], appliesIn: number, expiresIn: number) =>
      mockAllowlistPolicyWithChange({
        operation,
        appliesAt: at(appliesIn),
        expiresAt: at(expiresIn),
        requestedAt: at(appliesIn - 24),
      })

    beforeEach(() => {
      jest.spyOn(Date, 'now').mockReturnValue(NOW)
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it('counts down the waiting period, with the apply button disabled', () => {
      render(<AllowlistDrawer {...SHARED} policy={change('update', 24 - 1 / 60, 192)} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.getByText('Your changes can be applied in 23 hours 59 minutes')).toBeInTheDocument()
      expect(
        screen.getByText(
          'From Oct 28, 2026 · 11:59 UTC, a second transaction will need to be executed to apply them. Until then, the current rules apply.',
        ),
      ).toBeInTheDocument()
      expect(screen.getByText('Waiting period')).toBeInTheDocument()
      expect(screen.getByText('23 hours 59 minutes left')).toBeInTheDocument()
      expect(screen.getByText('Requested')).toBeInTheDocument()
      expect(screen.getByText('Oct 27, 2026 · 11:59 UTC')).toBeInTheDocument()
      expect(screen.getByText('Can be applied from')).toBeInTheDocument()
      expect(screen.getByText('Apply by')).toBeInTheDocument()
      expect(screen.getByTestId('policy-change-edit')).toHaveTextContent('Edit')
      expect(screen.getByTestId('policy-status-edit-in-delay')).toHaveTextContent('In delay')
      expect(screen.getByRole('button', { name: 'Apply in 23 hours 59 minutes' })).toBeDisabled()
      expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    })

    it('should say the allowlist stays active until the removal applies, when a removal waits out the delay', () => {
      render(<AllowlistDrawer {...SHARED} policy={change('remove', 1 / 6, 168)} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.getByText('Your allowlist can be removed in 10 minutes')).toBeInTheDocument()
      expect(screen.getByText(/Until then, the allowlist stays active\.$/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Apply in 10 minutes' })).toBeDisabled()
    })

    it('words the waiting period for a first allowlist', () => {
      render(<AllowlistDrawer {...SHARED} policy={change('create', 1 / 6, 168)} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.getByText('Your allowlist can be applied in 10 minutes')).toBeInTheDocument()
      expect(screen.getByText(/Until then, transactions aren't checked against it\.$/)).toBeInTheDocument()
    })

    it('hides the policy overview and the existing policies while the request waits', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={change('update', 5, 173)}
          viewer={MOCK_VIEWERS.signer}
          uncoveredSpendingLimitCount={2}
        />,
      )

      expect(screen.queryByText('Policy overview')).not.toBeInTheDocument()
      expect(screen.queryByTestId('allowlist-uncovered-spending-limits')).not.toBeInTheDocument()
      expect(screen.getByText('Safe account')).toBeInTheDocument()
    })

    it("names the Safe's signatures and the deadline once the delay is over, and lets a signer apply", async () => {
      const onApply = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={change('update', -1, 167)}
          viewer={MOCK_VIEWERS.signer}
          signatures={{ threshold: 2, owners: 3 }}
          onApply={onApply}
        />,
      )

      expect(screen.getByText('Your changes are ready to apply')).toBeInTheDocument()
      expect(
        screen.getByText(
          'They take effect once a second transaction is executed. It needs 2 of 3 signatures and must be executed by Nov 3, 2026 · 11:00 UTC.',
        ),
      ).toBeInTheDocument()
      expect(screen.getByText('Apply window')).toBeInTheDocument()
      expect(screen.getByText('6 days left')).toBeInTheDocument()
      expect(screen.getByText('Ready since')).toBeInTheDocument()
      expect(screen.getByText('Any signer or proposer can apply or cancel this change.')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Review transaction' }))

      expect(onApply).toHaveBeenCalledTimes(1)
    })

    it("falls back to the Safe account's signatures until its setup has loaded", () => {
      render(<AllowlistDrawer {...SHARED} policy={change('create', -1, 167)} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.getByText('Your allowlist is ready to apply')).toBeInTheDocument()
      expect(
        screen.getByText(
          /^It takes effect once a second transaction is executed\. It needs the Safe account's signatures/,
        ),
      ).toBeInTheDocument()
    })

    it('keeps apply disabled for a wallet that is neither a signer nor a proposer', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockReadyToApplyAllowlist()}
          viewer={MOCK_VIEWERS.nonSigner}
          onApply={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
      expect(
        screen.getByText('Only signers and proposers of this Safe account can apply this allowlist.'),
      ).toBeInTheDocument()
    })

    it.each([
      ['waits out the delay', change('create', 1 / 6, 168)],
      ['is ready to apply', change('create', -1, 167)],
    ])('should offer no cancel of a new allowlist that %s', (_, policy) => {
      render(<AllowlistDrawer {...SHARED} policy={policy} viewer={MOCK_VIEWERS.signer} onCancel={jest.fn()} />)

      expect(screen.queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
    })

    it.each([
      ['a new allowlist', 'create', 'Connect a signer or proposer wallet to apply the allowlist.'],
      ['an edit', 'update', 'Connect a signer or proposer wallet to apply or cancel the edit.'],
      ['a removal', 'remove', 'Connect a signer or proposer wallet to apply or cancel the removal.'],
    ] as const)(
      'should, when no wallet is connected and %s is ready to apply, say what connecting one allows',
      (_, operation, sentence) => {
        render(<AllowlistDrawer {...SHARED} policy={change(operation, -1, 167)} viewer={MOCK_VIEWERS.disconnected} />)

        expect(screen.getByRole('button', { name: 'Connect wallet' })).toBeEnabled()
        expect(screen.getByText(sentence)).toBeInTheDocument()
      },
    )

    it('should, when the plan of the Workspace does not include policies and a new allowlist is ready to apply, ask for the upgrade to apply it', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={change('create', -1, 167)}
          viewer={MOCK_VIEWERS.signer}
          onApply={jest.fn()}
          isLocked
        />,
      )

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to apply this allowlist.')).toBeInTheDocument()
    })

    it('should, when the plan of the Workspace does not include policies and a change is ready to apply, disable Review transaction and ask a signer for the upgrade', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={change('update', -1, 167)}
          viewer={MOCK_VIEWERS.signer}
          onApply={jest.fn()}
          isLocked
        />,
      )

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to apply or cancel this change.')).toBeInTheDocument()
      expect(screen.queryByText('Any signer or proposer can apply or cancel this change.')).not.toBeInTheDocument()
    })

    it('should, when the plan of the Workspace does not include policies and the wallet is neither a signer nor a proposer, keep saying that only signers and proposers can apply', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={change('update', -1, 167)}
          viewer={MOCK_VIEWERS.nonSigner}
          onApply={jest.fn()}
          isLocked
        />,
      )

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
      expect(
        screen.getByText('Only signers and proposers of this Safe account can apply or cancel this change.'),
      ).toBeInTheDocument()
      expect(screen.queryByText('Upgrade to Business to apply or cancel this change.')).not.toBeInTheDocument()
    })

    it('reports an expired request in red with the edit and expired tags, and offers to discard it', async () => {
      const onDiscard = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={change('update', -200, -24)}
          viewer={MOCK_VIEWERS.signer}
          onDiscard={onDiscard}
        />,
      )

      expect(screen.getByRole('alert')).toHaveTextContent('Your changes expired')
      expect(
        screen.getByText(
          "They weren't applied by Oct 26, 2026 · 12:00 UTC, so they can't take effect anymore. The current rules stay in place.",
        ),
      ).toBeInTheDocument()
      const request = screen.getByText('Request').closest('section') as HTMLElement
      expect(within(request).getByText('Expired')).toBeInTheDocument()
      expect(screen.getByTestId('policy-change-edit')).toHaveTextContent('Edit')
      expect(screen.getByTestId('policy-status-edit-expired')).toHaveTextContent('Expired')
      expect(screen.getByText('To make these changes, edit the allowlist again.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Apply|Review transaction/ })).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Discard' }))

      expect(onDiscard).toHaveBeenCalledTimes(1)
    })

    it('disables Discard until a discard flow is passed in', () => {
      render(<AllowlistDrawer {...SHARED} policy={mockExpiredRequestAllowlist()} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.getByRole('alert')).toHaveTextContent('Your allowlist expired')
      expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
    })

    it('leaves the Requested row out when the request time is unknown', () => {
      const policy = mockAllowlistPolicyWithChange({ operation: 'update', appliesAt: at(5), expiresAt: at(173) })
      render(<AllowlistDrawer {...SHARED} policy={policy} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.queryByText('Requested')).not.toBeInTheDocument()
      expect(screen.getByText('Can be applied from')).toBeInTheDocument()
    })
  })

  describe('a removal that can no longer apply', () => {
    const removalOf = <T extends AllowlistDrawerPolicy>(policy: T): T => ({
      ...policy,
      data: mockPendingAllowlistRemoval().data,
    })

    it('should, when the removal expired, list the rules in force without marking any as removed', () => {
      const nowSeconds = Math.floor(Date.now() / 1_000)
      const policy = removalOf(
        mockAllowlistPolicyWithChange({
          operation: 'remove',
          appliesAt: nowSeconds - 8 * 86_400,
          expiresAt: nowSeconds - 86_400,
        }),
      )

      render(<AllowlistDrawer {...SHARED} policy={policy} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.getByRole('alert')).toHaveTextContent('Your removal expired')
      expect(screen.getAllByTestId('allowlist-token-island')).toHaveLength(2)
      expect(screen.getAllByTestId('allowlist-recipient')).toHaveLength(5)
      expect(screen.queryByText('Removed')).not.toBeInTheDocument()
      expect(document.querySelector('.line-through')).not.toBeInTheDocument()
    })

    it('should, when the signing window of the removal closed, list the rules in force without marking any as removed', () => {
      setup({ ...removalOf(mockExpiredPendingAllowlist()), operation: 'remove', step: 'request' })

      expect(screen.getByTestId('policy-status-removal-expired')).toHaveTextContent('Expired')
      expect(screen.getAllByTestId('allowlist-recipient')).toHaveLength(5)
      expect(screen.queryByText('Removed')).not.toBeInTheDocument()
    })

    it.each([undefined, 'replaced', 'deleted'] as const)(
      'should, when the transaction of the removal failed (%s), list the rules in force without marking any as removed',
      (failureReason) => {
        render(
          <AllowlistDrawer
            {...SHARED}
            policy={{ ...removalOf(mockFailedAllowlist()), operation: 'remove' }}
            viewer={MOCK_VIEWERS.signer}
            failureReason={failureReason}
          />,
        )

        expect(screen.getByTestId('policy-status-failed')).toHaveTextContent('Failed')
        expect(screen.getAllByTestId('allowlist-recipient')).toHaveLength(5)
        expect(screen.queryByText('Removed')).not.toBeInTheDocument()
      },
    )
  })

  it('says how long is left to sign a pending transaction', () => {
    setup(mockPendingAllowlist())

    expect(screen.getByText('Time to sign')).toBeInTheDocument()
    expect(screen.getByText(/^6 days left · until /)).toBeInTheDocument()
  })

  it('leaves the time to sign out when the expiry is unknown', () => {
    setup(mockPendingAllowlist({ expiresAt: undefined }))

    expect(screen.getByText('Pending signatures')).toBeInTheDocument()
    expect(screen.queryByText('Time to sign')).not.toBeInTheDocument()
  })

  it('should disable Remove, when no removal flow is passed in', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockActiveAllowlist()} viewer={MOCK_VIEWERS.signer} />)

    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
  })

  it('should say the allowlist is removed, show the guard removal as pending and offer to remove the guard, when an applied removal waits for it', async () => {
    const onRemoveGuard = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={asActivePolicy(mockAllowlistPolicy({ data: { entries: [] }, awaitingGuardRemoval: true }))}
        viewer={MOCK_VIEWERS.signer}
        onRemoveGuard={onRemoveGuard}
      />,
    )

    expect(screen.getByText('Your allowlist is removed')).toBeInTheDocument()
    expect(
      screen.getByText("Remove the guard to finish. Until then, this Safe account can't send anything."),
    ).toBeInTheDocument()
    expect(screen.getByTestId('policy-change-guard-removal')).toHaveTextContent('Guard removal')
    expect(screen.getByTestId('policy-status-guard-removal-pending')).toHaveTextContent('Pending')
    expect(screen.queryByText('Who can receive funds')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove guard' }))

    expect(onRemoveGuard).toHaveBeenCalledTimes(1)
  })

  it("should, when an applied removal waits for the guard to come off, count none of the Safe's signatures in the status", async () => {
    const policy = mockAllowlistAwaitingGuardRemoval()
    server.use(
      http.get(`${GATEWAY_URL}/v2/safes`, () =>
        HttpResponse.json([
          {
            address: { value: policy.safe.address },
            chainId: policy.safe.chainId,
            threshold: 2,
            owners: [{ value: faker.finance.ethereumAddress() }, { value: faker.finance.ethereumAddress() }],
            fiatTotal: '0',
            queued: 0,
          },
        ]),
      ),
    )

    render(<AllowlistDrawer {...SHARED} policy={policy} viewer={MOCK_VIEWERS.signer} />)

    await waitFor(() =>
      expect(screen.getByTestId('policy-status-guard-removal-pending')).toHaveTextContent('Pending · 0/2'),
    )
  })

  it('should disable Remove guard and say why, when the wallet is neither a signer nor a proposer', () => {
    setup(
      asActivePolicy(mockAllowlistPolicy({ data: { entries: [] }, awaitingGuardRemoval: true })),
      MOCK_VIEWERS.nonSigner,
    )

    expect(screen.getByRole('button', { name: 'Remove guard' })).toBeDisabled()
    expect(
      screen.getByText('Only signers and proposers of this Safe account can remove the guard.'),
    ).toBeInTheDocument()
  })

  it('should, when the plan of the Workspace does not include policies and an applied removal waits for the guard removal, disable Remove guard and ask a signer for the upgrade', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockAllowlistAwaitingGuardRemoval()}
        viewer={MOCK_VIEWERS.signer}
        onRemoveGuard={jest.fn()}
        isLocked
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove guard' })).toBeDisabled()
    expect(screen.getByText('Upgrade to Business to remove the guard.')).toBeInTheDocument()
    expect(screen.queryByText('Any signer or proposer can start this transaction.')).not.toBeInTheDocument()
  })

  it('should, when the plan of the Workspace does not include policies and the wallet is neither a signer nor a proposer, keep saying that only signers and proposers can remove the guard', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockAllowlistAwaitingGuardRemoval()}
        viewer={MOCK_VIEWERS.nonSigner}
        onRemoveGuard={jest.fn()}
        isLocked
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove guard' })).toBeDisabled()
    expect(
      screen.getByText('Only signers and proposers of this Safe account can remove the guard.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Upgrade to Business to remove the guard.')).not.toBeInTheDocument()
  })

  it('says the guard is removed on an unenforced allowlist, hides who enforces it and offers no action', () => {
    setup(mockUnenforcedAllowlist())

    expect(screen.getByText('Safe policy guard removed')).toBeInTheDocument()
    expect(screen.getByText('Allowlist not applied as the guard is removed.')).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-unenforced')).toHaveTextContent('Not enforced')
    expect(screen.queryByTestId(/^policy-change-/)).not.toBeInTheDocument()
    expect(screen.queryByText('Enforced by')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })

  it('should, when only the module guard slot is empty, say the allowlist is not fully applied, read partly enforced and let a signer remove it', async () => {
    const onRemove = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('module')}
        viewer={MOCK_VIEWERS.signer}
        onEdit={mockEdit}
        onRemove={onRemove}
      />,
    )

    expect(screen.getByText('Safe policy guard only partly enabled')).toBeInTheDocument()
    expect(
      screen.getByText(
        "Allowlist not fully applied: the Safe policy guard isn't set as the module guard, so transactions sent through modules skip it. To fix this, remove the allowlist and set it up again.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-partly-enforced')).toHaveTextContent('Partly enforced')
    expect(screen.getByText('To fix this, remove the allowlist and set it up again.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it('should, when only the module guard slot is empty and no removal flow is passed in, disable Remove', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockPartlyEnabledAllowlist('module')} viewer={MOCK_VIEWERS.signer} />)

    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
  })

  it('should, when only the module guard slot is empty and the plan of the Workspace does not include policies, disable Remove and ask a signer for the upgrade', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('module')}
        viewer={MOCK_VIEWERS.signer}
        onRemove={jest.fn()}
        isLocked
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
    expect(screen.getByText('Upgrade to Business to edit or remove the recipient allowlist.')).toBeInTheDocument()
    expect(screen.queryByText('To fix this, remove the allowlist and set it up again.')).not.toBeInTheDocument()
  })

  it('should, when only the module guard slot is empty, the plan of the Workspace does not include policies and the wallet is neither a signer nor a proposer, keep saying that only signers and proposers can remove it', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('module')}
        viewer={MOCK_VIEWERS.nonSigner}
        onRemove={jest.fn()}
        isLocked
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
    expect(
      screen.getByText('Only signers and proposers of this Safe account can remove this allowlist.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Upgrade to Business to edit or remove the recipient allowlist.')).not.toBeInTheDocument()
  })

  it('confirms a just activated allowlist with a green banner naming the Safe and counting the recipients', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockActiveAllowlist()} viewer={MOCK_VIEWERS.signer} justActivated />)

    expect(screen.getByRole('alert')).toHaveTextContent('Your allowlist is now active')
    expect(
      screen.getByText(
        'Treasury can only send the allowed tokens to the 3 allowed recipients. Further changes will take 1 minute to apply.',
      ),
    ).toBeInTheDocument()
  })

  it('shows no activation banner unless the allowlist was just activated', () => {
    render(<AllowlistDrawer {...SHARED} policy={mockActiveAllowlist()} viewer={MOCK_VIEWERS.signer} />)

    expect(screen.queryByText('Your allowlist is now active')).not.toBeInTheDocument()
  })

  it('lists the spending limits the allowlist does not cover when only the module guard slot is empty', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('module')}
        viewer={MOCK_VIEWERS.signer}
        uncoveredSpendingLimitCount={2}
      />,
    )

    expect(screen.getByText('2 spending limits')).toBeInTheDocument()
    expect(screen.getByText('Not covered')).toBeInTheDocument()
    expect(screen.getByText(NOT_COVERED_LINE)).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-partly-enforced')).toHaveTextContent('Partly enforced')
  })

  it('lists no uncovered spending limits when the allowlist is not enforced at all', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('transaction')}
        viewer={MOCK_VIEWERS.signer}
        uncoveredSpendingLimitCount={2}
      />,
    )

    expect(screen.queryByTestId('allowlist-uncovered-spending-limits')).not.toBeInTheDocument()
  })

  it('says "1 spending limit" for a single uncovered spending limit', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('module')}
        viewer={MOCK_VIEWERS.signer}
        uncoveredSpendingLimitCount={1}
      />,
    )

    expect(screen.getByText('1 spending limit')).toBeInTheDocument()
  })

  it('shows no existing policies section when no spending limit is uncovered', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        uncoveredSpendingLimitCount={0}
      />,
    )

    expect(screen.queryByTestId('allowlist-uncovered-spending-limits')).not.toBeInTheDocument()
  })

  it('shows no existing policies section on an unenforced allowlist', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockUnenforcedAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        uncoveredSpendingLimitCount={2}
      />,
    )

    expect(screen.queryByTestId('allowlist-uncovered-spending-limits')).not.toBeInTheDocument()
  })
  describe('the cancel of a requested change', () => {
    const queuedApply = (operation: 'update' | 'remove') =>
      mockPendingAllowlist({ operation, step: 'apply', expiresAt: undefined })

    it('should, while an edit waits out the delay, let a signer start its cancel under the disabled apply', async () => {
      const onCancel = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={mockAllowlistChangePending()}
          viewer={MOCK_VIEWERS.signer}
          onCancel={onCancel}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Cancel edit' }))

      expect(onCancel).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: /^Apply in / })).toBeDisabled()
    })

    it('should name the removal, when a removal waits out the delay', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockAllowlistRemovalScheduled()}
          viewer={MOCK_VIEWERS.signer}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Cancel removal' })).toBeEnabled()
    })

    it('should offer the cancel next to Review transaction, when the change is ready to apply', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockReadyToApplyAllowlist('update')}
          viewer={MOCK_VIEWERS.signer}
          onApply={jest.fn()}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeEnabled()
    })

    it.each([
      [
        'the wallet is neither a signer nor a proposer',
        { viewer: MOCK_VIEWERS.nonSigner },
        'Only signers and proposers of this Safe account can apply or cancel this change.',
      ],
      [
        'the plan of the Workspace does not include policies',
        { viewer: MOCK_VIEWERS.signer, isLocked: true },
        'Upgrade to Business to apply or cancel this change.',
      ],
    ])(
      'should, when %s and the change is ready to apply, disable both buttons under one line that covers both',
      (_, props, line) => {
        render(
          <AllowlistDrawer
            {...SHARED}
            policy={mockReadyToApplyAllowlist('update')}
            onApply={jest.fn()}
            onCancel={jest.fn()}
            {...props}
          />,
        )

        expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
        expect(screen.getByText(line)).toBeInTheDocument()
        expect(screen.queryByTestId('cancel-change-hint')).not.toBeInTheDocument()
      },
    )

    it('should let a proposer start the cancel', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockAllowlistChangePending()}
          viewer={MOCK_VIEWERS.proposer}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeEnabled()
    })

    it('should offer no cancel, when no cancel flow is passed in', () => {
      render(<AllowlistDrawer {...SHARED} policy={mockAllowlistChangePending()} viewer={MOCK_VIEWERS.signer} />)

      expect(screen.queryByRole('button', { name: 'Cancel edit' })).not.toBeInTheDocument()
    })

    it('should disable the cancel and say why, when the wallet is neither a signer nor a proposer', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockAllowlistChangePending()}
          viewer={MOCK_VIEWERS.nonSigner}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
      expect(screen.getByTestId('cancel-change-hint')).toHaveTextContent(
        'Only signers and proposers of this Safe account can cancel the edit.',
      )
    })

    it('should, when no wallet is connected while the delay runs, offer to connect one in place of the cancel', async () => {
      const onConnectWallet = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={mockAllowlistChangePending()}
          viewer={MOCK_VIEWERS.disconnected}
          onConnectWallet={onConnectWallet}
          onCancel={jest.fn()}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Connect wallet' }))

      expect(onConnectWallet).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('cancel-change-hint')).toHaveTextContent(
        'Connect a signer or proposer wallet to cancel the edit.',
      )
      expect(screen.queryByRole('button', { name: 'Cancel edit' })).not.toBeInTheDocument()
    })

    it.each([
      ['an edit', mockAllowlistChangePending(), 'Cancel edit', 'Upgrade to Business to cancel the edit.'],
      ['a removal', mockAllowlistRemovalScheduled(), 'Cancel removal', 'Upgrade to Business to cancel the removal.'],
    ])(
      'should, when the plan of the Workspace does not include policies, disable the cancel of %s and ask for the upgrade',
      (_, policy, label, upgradeLine) => {
        render(
          <AllowlistDrawer {...SHARED} policy={policy} viewer={MOCK_VIEWERS.signer} onCancel={jest.fn()} isLocked />,
        )

        expect(screen.getByRole('button', { name: label })).toBeDisabled()
        expect(screen.getByTestId('cancel-change-hint')).toHaveTextContent(upgradeLine)
      },
    )

    it('should, when the plan does not include policies and the wallet can not start the cancel, keep saying who can', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockAllowlistChangePending()}
          viewer={MOCK_VIEWERS.nonSigner}
          onCancel={jest.fn()}
          isLocked
        />,
      )

      expect(screen.getByTestId('cancel-change-hint')).toHaveTextContent(
        'Only signers and proposers of this Safe account can cancel the edit.',
      )
    })

    it('should offer Discard and no cancel, when the requested change expired', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockExpiredRequestAllowlist('update')}
          viewer={MOCK_VIEWERS.signer}
          onDiscard={jest.fn()}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Cancel / })).not.toBeInTheDocument()
    })

    it.each([
      ['an edit', 'update', 'Cancel edit'],
      ['a removal', 'remove', 'Cancel removal'],
    ] as const)(
      'should, when the apply of %s is queued, let a signer start the cancel under Review transaction',
      async (_, operation, label) => {
        const onCancel = jest.fn()
        const { user } = renderWithUserEvent(
          <AllowlistDrawer
            {...SHARED}
            policy={queuedApply(operation)}
            viewer={MOCK_VIEWERS.signer}
            onReviewTransaction={jest.fn()}
            onCancel={onCancel}
          />,
        )

        await user.click(screen.getByRole('button', { name: label }))

        expect(onCancel).toHaveBeenCalledTimes(1)
        expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
      },
    )

    it('should, when the apply is queued, let a proposer start the cancel under the transaction link', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={queuedApply('update')}
          viewer={MOCK_VIEWERS.proposer}
          transactionLink="https://app.safe.global/transactions/tx?id=0x4b7e"
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Copy transaction link' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeEnabled()
    })

    it('should offer the cancel alone, while the link of the queued apply is not known yet', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={queuedApply('update')}
          viewer={MOCK_VIEWERS.signerWhoSigned}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeEnabled()
      expect(screen.queryByRole('button', { name: 'Copy transaction link' })).not.toBeInTheDocument()
    })

    it('should, when the plan does not include policies, disable the cancel of a queued apply and ask for the upgrade', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={queuedApply('update')}
          viewer={MOCK_VIEWERS.signer}
          onReviewTransaction={jest.fn()}
          onCancel={jest.fn()}
          isLocked
        />,
      )

      expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeDisabled()
      expect(screen.getByTestId('cancel-change-hint')).toHaveTextContent('Upgrade to Business to cancel the edit.')
    })

    it('should offer no cancel, when the queued transaction is the request itself', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockPendingAllowlist({ operation: 'update', step: 'request' })}
          viewer={MOCK_VIEWERS.signer}
          onReviewTransaction={jest.fn()}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.queryByRole('button', { name: /^Cancel / })).not.toBeInTheDocument()
    })
  })
})
