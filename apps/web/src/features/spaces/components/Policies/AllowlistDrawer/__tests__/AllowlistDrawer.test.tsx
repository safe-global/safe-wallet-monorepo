import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { chainBuilder } from '@/tests/builders/chains'
import { render, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import { MOCK_ADDRESSES, MOCK_TOKENS, MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  mockActiveAllowlist,
  mockActivatingAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
  mockAllowlistPolicy,
  mockExpiredPendingAllowlist,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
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

  it('summarises the distinct recipients and tokens', () => {
    setup(mockActiveAllowlist())

    expect(screen.getByText('3 recipients')).toBeInTheDocument()
    expect(screen.getByText('2 tokens')).toBeInTheDocument()
  })

  it('lists each recipient with its address book name once expanded', async () => {
    const { user } = setup(mockActiveAllowlist())

    await user.click(screen.getByRole('button', { name: 'Show recipient details' }))

    expect(screen.getAllByTestId('allowlist-recipient')).toHaveLength(3)
    expect(screen.getByText('Alice Contractor')).toBeInTheDocument()
  })

  it('finds a recipient name whatever the casing of the address book key', async () => {
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        names={{ [MOCK_ADDRESSES.alice.toLowerCase()]: 'Alice Contractor' }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Show recipient details' }))

    expect(screen.getByText('Alice Contractor')).toBeInTheDocument()
  })

  it('names the details toggle by what it will do, and closes the list again', async () => {
    const { user } = setup(mockActiveAllowlist())

    await user.click(screen.getByRole('button', { name: 'Show recipient details' }))

    const toggle = screen.getByRole('button', { name: 'Hide recipient details' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await user.click(toggle)

    expect(screen.getByRole('button', { name: 'Show recipient details' })).toHaveAttribute('aria-expanded', 'false')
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

  it.each([
    ['scheduled', mockAllowlistChangePending()],
    ['activating', mockActivatingAllowlist()],
    ['ready to apply', mockReadyToApplyAllowlist()],
    ['expired request', mockExpiredRequestAllowlist()],
    ['awaiting guard removal', mockAllowlistAwaitingGuardRemoval()],
    ['unenforced', mockUnenforcedAllowlist()],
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

  it('lists each token once expanded', async () => {
    const { user } = setup(mockActiveAllowlist())

    await user.click(screen.getByRole('button', { name: 'Show token details' }))

    expect(screen.getAllByTestId('allowlist-token').map((token) => token.textContent)).toEqual(['USDC', 'USDT'])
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
    expect(screen.getByText('Connect a signer wallet to edit.')).toBeInTheDocument()
  })

  it('should offer only a disabled Edit and say why, when the wallet is not a signer', () => {
    setup(mockActiveAllowlist(), MOCK_VIEWERS.nonSigner)

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    expect(screen.getByText('Only signers of this Safe account can edit this allowlist.')).toBeInTheDocument()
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

  it('marks every recipient and token as removed while a removal is pending', async () => {
    const { user } = setup(mockPendingAllowlistRemoval())

    expect(screen.getByText('This allowlist is still active until the removal is executed.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show recipient details' }))
    await user.click(screen.getByRole('button', { name: 'Show token details' }))

    expect(screen.getAllByText('Removed')).toHaveLength(7)
  })

  it('should strike through each recipient and token, when a removal is pending', async () => {
    const { user } = setup(mockPendingAllowlistRemoval())

    await user.click(screen.getByRole('button', { name: 'Show recipient details' }))
    await user.click(screen.getByRole('button', { name: 'Show token details' }))

    const [recipient] = screen.getAllByTestId('allowlist-recipient')
    const [token] = screen.getAllByTestId('allowlist-token')

    expect(recipient.querySelector('.line-through')).toBeInTheDocument()
    expect(token.querySelector('.line-through')).toBeInTheDocument()
  })

  it('keeps the current recipients unmarked while an update is pending', () => {
    setup(mockPendingAllowlistUpdate())

    expect(screen.getByText('The current recipients still apply until the change is executed.')).toBeInTheDocument()
    expect(screen.queryByText('Removed')).not.toBeInTheDocument()
  })

  it('should count the resulting recipients and tokens, when an edit is pending', () => {
    setup(mockPendingAllowlistEdit())

    expect(screen.getByText('3 recipients')).toBeInTheDocument()
    expect(screen.getByText('2 tokens')).toBeInTheDocument()
  })

  it('should list unchanged, added and removed recipients and tokens without a click, when an edit is pending', () => {
    setup(mockPendingAllowlistEdit())

    expect(screen.getByRole('button', { name: 'Hide recipient details' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Hide token details' })).toHaveAttribute('aria-expanded', 'true')

    const recipients = screen.getAllByTestId('allowlist-recipient')
    expect(recipients.map((row) => within(row).queryByText(/^(Added|Removed)$/)?.textContent ?? null)).toEqual([
      null,
      null,
      'Added',
      'Removed',
    ])
    expect(recipients[3].querySelector('.line-through')).toBeInTheDocument()
    expect(recipients[2].querySelector('.line-through')).not.toBeInTheDocument()

    const tokens = screen.getAllByTestId('allowlist-token')
    expect(tokens.map((row) => row.textContent)).toEqual(['USDC', 'UNKNOWNAdded', 'USDTRemoved'])
    expect(within(tokens[2]).getByText('USDT')).toHaveClass('line-through')
    expect(within(tokens[0]).getByText('USDC')).not.toHaveClass('line-through')
  })

  it('should preview only the remaining recipients and tokens, when an edit removes some', () => {
    const edit = mockPendingAllowlistEdit()
    setup({
      ...edit,
      data: {
        entries: [{ token: MOCK_TOKENS.usdc, recipients: [{ account: MOCK_ADDRESSES.alice, permission: 'ALWAYS' }] }],
        changes: {
          recipients: [
            { address: MOCK_ADDRESSES.alice },
            { address: MOCK_ADDRESSES.bob, change: 'removed' },
            { address: MOCK_ADDRESSES.unresolved, change: 'removed' },
          ],
          tokens: [MOCK_TOKENS.usdc, { ...MOCK_TOKENS.usdt, change: 'removed' }],
        },
      },
    })

    const recipientSummary = screen.getByRole('button', { name: 'Hide recipient details' })
    const tokenSummary = screen.getByRole('button', { name: 'Hide token details' })

    expect(recipientSummary.querySelectorAll('[data-slot="avatar"]')).toHaveLength(1)
    expect(
      within(tokenSummary)
        .getAllByTitle(/^USD/)
        .map((icon) => icon.getAttribute('title')),
    ).toEqual(['USDC'])
  })

  it('should preview every recipient and token, when a removal is pending', () => {
    setup(mockPendingAllowlistRemoval())

    const recipientSummary = screen.getByRole('button', { name: 'Show recipient details' })
    const tokenSummary = screen.getByRole('button', { name: 'Show token details' })

    expect(recipientSummary.querySelectorAll('[data-slot="avatar"]')).toHaveLength(3)
    expect(within(tokenSummary).getAllByTitle(/^USD/)).toHaveLength(2)
  })

  it('should mark no recipient or token, when the allowlist is active', async () => {
    const { user } = setup(mockActiveAllowlist())

    expect(screen.getByRole('button', { name: 'Show recipient details' })).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: 'Show recipient details' }))
    await user.click(screen.getByRole('button', { name: 'Show token details' }))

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
        policy={mockProcessingAllowlist({ operation: 'remove' })}
        viewer={MOCK_VIEWERS.signer}
      />,
    )

    expect(
      screen.getByText('After 1 minute, a second transaction needs to be executed to remove the allowlist.'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Removed')).toHaveLength(2)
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
      expect(screen.getByText('Any signer can start this transaction.')).toBeInTheDocument()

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

    it('keeps apply disabled for a wallet that is not a signer', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockReadyToApplyAllowlist()}
          viewer={MOCK_VIEWERS.nonSigner}
          onApply={jest.fn()}
        />,
      )

      expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
      expect(screen.getByText('Only signers of this Safe account can apply this allowlist.')).toBeInTheDocument()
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

  it('should disable Remove guard and say why, when the wallet is not a signer', () => {
    setup(
      asActivePolicy(mockAllowlistPolicy({ data: { entries: [] }, awaitingGuardRemoval: true })),
      MOCK_VIEWERS.nonSigner,
    )

    expect(screen.getByRole('button', { name: 'Remove guard' })).toBeDisabled()
    expect(screen.getByText('Only signers of this Safe account can remove the guard.')).toBeInTheDocument()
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

  it('lists the spending limits the allowlist does not cover, keeping the allowlist active', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
        uncoveredSpendingLimitCount={2}
      />,
    )

    expect(screen.getByText('2 spending limits')).toBeInTheDocument()
    expect(screen.getByText('Not covered')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('says "1 spending limit" for a single uncovered spending limit', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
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
})
