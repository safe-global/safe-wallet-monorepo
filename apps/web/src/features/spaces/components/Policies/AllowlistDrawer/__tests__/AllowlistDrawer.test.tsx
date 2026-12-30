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
  mockAllowlistCancel,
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
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import type {
  AllowlistScheduledChange,
  PendingAllowlistPolicy,
  QueuedAllowlistPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { NOT_COVERED_LINE } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { asActivePolicy } from '../../../../public/utils/policies'
import type { AllowlistCancelRow } from '../../utils/allowlistCancel'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import type { ActiveAllowlistPolicy, AllowlistDrawerPolicy } from '../resolveState'
import AllowlistDrawer, { type AllowlistDrawerProps } from '../AllowlistDrawer'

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
  overview: { enforcedBy: 'Safe policy contract' },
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

beforeEach(() => mockGuardDelay.mockReturnValue(POLICY_GUARD_DELAY_SECONDS))

describe('AllowlistDrawer', () => {
  it('should, when the allowlist is active, show one island per token with the recipients of that token', () => {
    setup(mockActiveAllowlist())

    const islands = screen.getAllByTestId('allowlist-token-island')

    expect(islands.map((island) => within(island).getByTestId('allowlist-token-symbol').textContent)).toEqual([
      'USDC',
      'USDT',
    ])
    expect(islands.map((island) => within(island).getAllByTestId('allowlist-recipient').length)).toEqual([3, 2])
  })

  it('should show when the allowlist was last updated, when the overview has the date', () => {
    const lastUpdated = 'Oct 12, 2026 · 13:02 UTC'

    renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        overview={{ enforcedBy: 'Safe policy contract', lastUpdated }}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
      />,
    )

    expect(screen.getByText('Last updated').closest('dt')?.nextElementSibling).toHaveTextContent(lastUpdated)
  })

  it('should leave out the last updated row, when the overview has no date', () => {
    renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        overview={{ enforcedBy: 'Safe policy contract' }}
        policy={mockActiveAllowlist()}
        viewer={MOCK_VIEWERS.signer}
      />,
    )

    expect(screen.getByText('Enforced by')).toBeInTheDocument()
    expect(screen.queryByText('Last updated')).not.toBeInTheDocument()
  })

  it('should, when the allowlist is active, title each island by its token and count its recipients under a divider', () => {
    setup(mockActiveAllowlist())

    const islands = screen.getAllByTestId('allowlist-token-island')

    expect(islands.map((island) => within(island).getByTestId('allowlist-recipients-label').textContent)).toEqual([
      'Allowed recipients (3)',
      'Allowed recipients (2)',
    ])
    islands.forEach((island) => expect(within(island).getByRole('separator')).toBeInTheDocument())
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

  it("should show each token's contract address short under its symbol, with a copy button and a block explorer link", async () => {
    const policy = mockActiveAllowlist()
    const [{ token: usdc }] = policy.data.entries
    const chain = chainBuilder()
      .with({
        chainId: policy.safe.chainId,
        blockExplorerUriTemplate: {
          address: 'https://explorer.example/address/{{address}}',
          txHash: 'https://explorer.example/tx/{{txHash}}',
          api: 'https://explorer.example/api',
        },
      })
      .build()
    server.use(
      http.get(`${GATEWAY_URL}/v2/chains`, () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [chain] }),
      ),
    )

    render(<AllowlistDrawer {...SHARED} policy={policy} viewer={MOCK_VIEWERS.signer} />)

    const address = within(screen.getAllByTestId('allowlist-token-island')[0]).getByTestId(
      'allowlist-token-short-address',
    )
    const shortAddress = shortenAddress(usdc.address)
    expect(address).toHaveTextContent(shortAddress)
    expect(within(address).getByRole('button', { name: 'Copy to clipboard' })).toBeInTheDocument()
    expect(await within(address).findByRole('link', { name: 'View on explorer.example' })).toHaveAttribute(
      'href',
      `https://explorer.example/address/${usdc.address}`,
    )
  })

  it('should show the native asset without a contract address', () => {
    const eth = { address: ZERO_ADDRESS, symbol: 'ETH', decimals: 18, logoUri: null }
    const policy = mockAllowlistPolicy({
      data: { entries: [{ token: eth, recipients: [{ account: MOCK_ADDRESSES.alice, permission: 'ALWAYS' }] }] },
    })

    setup(asActivePolicy(policy))

    expect(screen.queryByTestId('allowlist-token-short-address')).not.toBeInTheDocument()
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

  it.each([
    ['a queued change can be executed', mockActiveAllowlist(), false, ['Edit', 'Remove'], 'Execute, reject or delete'],
    ['a queued change has expired', mockActiveAllowlist(), true, ['Edit', 'Remove'], 'Reject or delete'],
    [
      'a change is queued and the guard lacks the module slot',
      mockPartlyEnabledAllowlist('module'),
      false,
      ['Remove'],
      'Execute, reject or delete',
    ],
  ])(
    'should, when %s, disable the changes, say what to do first and link to the transaction',
    async (_, policy, isExpired, buttons, wayOut) => {
      const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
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
          onEdit={mockEdit}
          onRemove={jest.fn()}
          queuedTransaction={{ safeTxHash, isExpired }}
        />,
      )

      expect(await screen.findByTestId('queued-change-note')).toHaveTextContent(
        new RegExp(`^${wayOut} the queued transaction of this allowlist first\\.`),
      )
      expect(screen.getByRole('link', { name: 'View transaction' })).toHaveAttribute(
        'href',
        `/transactions/tx?safe=${encodeURIComponent(`${chain.shortName}:${policy.safe.address}`)}&id=${safeTxHash}`,
      )
      buttons.forEach((name) => expect(screen.getByRole('button', { name })).toBeDisabled())
    },
  )

  it.each([
    {
      case: 'the wallet is not a signer',
      viewer: MOCK_VIEWERS.nonSigner,
      hint: 'Only signers and proposers of this Safe account can edit this allowlist.',
    },
    {
      case: 'no wallet is connected',
      viewer: MOCK_VIEWERS.disconnected,
      hint: 'Connect a signer or proposer wallet to edit.',
    },
    {
      case: 'the plan does not include policies',
      viewer: MOCK_VIEWERS.signer,
      isLocked: true,
      hint: 'Upgrade to Business to edit or remove the recipient allowlist.',
    },
  ])('should, when an expired change is queued and $case, say that instead', ({ viewer, isLocked, hint }) => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })

    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockActiveAllowlist()}
        viewer={viewer}
        isLocked={isLocked}
        onEdit={mockEdit}
        onRemove={jest.fn()}
        queuedTransaction={{ safeTxHash, isExpired: true }}
      />,
    )

    expect(screen.getByText(hint)).toBeInTheDocument()
    expect(screen.queryByTestId('queued-change-note')).not.toBeInTheDocument()
    screen.queryAllByRole('button', { name: 'Edit' }).forEach((edit) => expect(edit).toBeDisabled())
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

  it('should, when the plan of the Workspace does not include policies, give the disabled Remove the look of the disabled Edit', () => {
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

    expect(screen.getByRole('button', { name: 'Remove' }).className).toBe(
      screen.getByRole('button', { name: 'Edit' }).className,
    )
  })

  it.each([
    ['scheduled', mockAllowlistChangePending()],
    ['activating', mockActivatingAllowlist()],
    ['ready to apply', mockReadyToApplyAllowlist()],
    ['expired request', mockExpiredRequestAllowlist()],
    ['awaiting guard removal', mockAllowlistAwaitingGuardRemoval()],
    ['unenforced', mockUnenforcedAllowlist()],
    ['enforced for the owners only', mockPartlyEnabledAllowlist('module')],
    ['enforced for modules only', mockPartlyEnabledAllowlist('transaction')],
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

  it('should, when an edit is pending, count the recipients a token keeps and gains, and not the ones it loses', () => {
    setup(mockPendingAllowlistEdit())

    const [usdc] = screen.getAllByTestId('allowlist-token-island')

    expect(within(usdc).getAllByTestId('allowlist-recipient')).toHaveLength(4)
    expect(within(usdc).getByTestId('allowlist-recipients-label')).toHaveTextContent('Allowed recipients (3)')
  })

  it('should, when an edit removes a token, keep its divider and leave its recipients unlabelled', () => {
    setup(mockPendingAllowlistEdit())

    const removed = screen.getAllByTestId('allowlist-token-island')[2]

    expect(within(removed).getByRole('separator')).toBeInTheDocument()
    expect(within(removed).queryByTestId('allowlist-recipients-label')).not.toBeInTheDocument()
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

    it('reports an expired request in red with the edit and expired tags, and offers only to discard it', () => {
      render(<AllowlistDrawer {...SHARED} policy={change('update', -200, -24)} viewer={MOCK_VIEWERS.signer} />)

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
      expect(screen.getByText('To change the rules, edit the allowlist again.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Apply|Review|Reject|Cancel/ })).not.toBeInTheDocument()
    })

    it('should, when the apply of an expired request is still queued, let a signer reject it', async () => {
      const onReject = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={change('update', -200, -24)}
          viewer={MOCK_VIEWERS.signer}
          related={{ hasQueuedApply: true }}
          onReject={onReject}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Reject transaction' }))

      expect(onReject).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('alert')).toHaveTextContent('Your changes expired')
    })

    it('should, when a first setup expired, say so and how to go on', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockExpiredRequestAllowlist('create')}
          viewer={MOCK_VIEWERS.signer}
          onDiscard={jest.fn()}
        />,
      )

      expect(screen.getByRole('alert')).toHaveTextContent('Your allowlist expired')
      expect(screen.getByText('To use an allowlist, set it up again.')).toBeInTheDocument()
    })

    it('should, when a first setup expired, let the viewer discard it', async () => {
      const onDiscard = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={mockExpiredRequestAllowlist('create')}
          viewer={MOCK_VIEWERS.signer}
          onDiscard={onDiscard}
        />,
      )

      await user.click(screen.getByRole('button', { name: 'Discard' }))

      expect(onDiscard).toHaveBeenCalledTimes(1)
    })

    it('should disable Discard on an expired first setup until a discard is passed in', () => {
      render(
        <AllowlistDrawer {...SHARED} policy={mockExpiredRequestAllowlist('create')} viewer={MOCK_VIEWERS.signer} />,
      )

      expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
    })

    it('should, when the plan of the Workspace does not include policies and a first setup expired, disable Discard and ask for the upgrade', async () => {
      const onDiscard = jest.fn()
      const { user } = renderWithUserEvent(
        <AllowlistDrawer
          {...SHARED}
          policy={mockExpiredRequestAllowlist('create')}
          viewer={MOCK_VIEWERS.signer}
          onDiscard={onDiscard}
          isLocked
        />,
      )

      const discard = screen.getByRole('button', { name: 'Discard' })
      expect(discard).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to discard this request.')).toBeInTheDocument()
      expect(screen.queryByText('To use an allowlist, set it up again.')).not.toBeInTheDocument()

      await user.click(discard)

      expect(onDiscard).not.toHaveBeenCalled()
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

  it('should disable Remove guard and say why, when another module guard on the Safe would be removed too', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockAllowlistAwaitingGuardRemoval()}
        viewer={MOCK_VIEWERS.signer}
        onRemoveGuard={jest.fn()}
        guardRemovalCheck="other-module-guard"
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove guard' })).toBeDisabled()
    expect(
      screen.getByText(
        "This Safe account has another module guard, which this would remove too. Remove the transaction guard in the Safe's settings instead.",
      ),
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

  it('should, when only the module guard slot is empty, say the allowlist is not fully applied, read partially enforced and let a signer remove it', async () => {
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
    expect(screen.getByTestId('policy-status-partly-enforced')).toHaveTextContent('Partially enforced')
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

  it('should, when only the transaction guard slot is empty, say the allowlist is not fully applied, read partially enforced and let a signer remove it', async () => {
    const onRemove = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('transaction')}
        viewer={MOCK_VIEWERS.signer}
        onRemove={onRemove}
      />,
    )

    expect(screen.getByText('Safe policy guard only partly enabled')).toBeInTheDocument()
    expect(
      screen.getByText(
        "Allowlist not fully applied: the Safe policy guard isn't set as the transaction guard, so the owners can still send any token to any address. To fix this, remove the allowlist and set it up again.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-partly-enforced')).toHaveTextContent('Partially enforced')

    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it('should, when only the transaction guard slot is empty and the plan of the Workspace does not include policies, disable Remove and ask a signer for the upgrade', () => {
    render(
      <AllowlistDrawer
        {...SHARED}
        policy={mockPartlyEnabledAllowlist('transaction')}
        viewer={MOCK_VIEWERS.signer}
        onRemove={jest.fn()}
        isLocked
      />,
    )

    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
    expect(screen.getByText('Upgrade to Business to edit or remove the recipient allowlist.')).toBeInTheDocument()
    expect(screen.queryByText('To fix this, remove the allowlist and set it up again.')).not.toBeInTheDocument()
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
    expect(screen.getByTestId('policy-status-partly-enforced')).toHaveTextContent('Partially enforced')
  })

  it('lists no uncovered spending limits when only the transaction guard slot is empty', () => {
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

    it('should offer no cancel, when the requested change expired', () => {
      render(
        <AllowlistDrawer
          {...SHARED}
          policy={mockExpiredRequestAllowlist('update')}
          viewer={MOCK_VIEWERS.signer}
          onCancel={jest.fn()}
        />,
      )

      expect(screen.getByTestId('policy-status-edit-expired')).toHaveTextContent('Expired')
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

const TRANSACTION_LINK = 'https://app.safe.global/transactions/tx?id=0x7c1d'

const executedCancelOf = (change: AllowlistRow): AllowlistCancelRow => ({
  ...mockAllowlistCancel(change),
  status: 'activating',
})

const queuedApplyAt = (nonce: number, overrides: Partial<QueuedAllowlistPolicy> = {}) =>
  withChangeRoot(
    mockPendingAllowlist({ operation: 'update', step: 'apply', expiresAt: undefined, nonce, ...overrides }),
  )

type WithSharedDefaults<Props> = Omit<Props, keyof typeof SHARED> & Partial<typeof SHARED>
type QueuedPanelProps = WithSharedDefaults<Extract<AllowlistDrawerProps, { policy: PendingAllowlistPolicy }>>
type ChangePanelProps = WithSharedDefaults<Extract<AllowlistDrawerProps, { policy: ActiveAllowlistPolicy }>>

const renderQueued = (props: QueuedPanelProps) => renderWithUserEvent(<AllowlistDrawer {...SHARED} {...props} />)

const renderChange = (props: ChangePanelProps) => renderWithUserEvent(<AllowlistDrawer {...SHARED} {...props} />)

describe('AllowlistDrawer on the row of a queued cancel', () => {
  describe.each([
    ['an edit', mockAllowlistChangePending(), 'edit', 'policy-change-cancel-edit', 'Cancel edit'],
    ['a removal', mockAllowlistRemovalScheduled(), 'removal', 'policy-change-cancel-removal', 'Cancel removal'],
  ])('when the cancel of %s has one of two signatures', (_, change, name, tagId, tag) => {
    const renderCancel = (onReviewTransaction = jest.fn()) =>
      renderQueued({
        policy: mockAllowlistCancel(change, { confirmationsSubmitted: 1, confirmationsRequired: 2 }),
        viewer: MOCK_VIEWERS.signer,
        onReviewTransaction,
      })

    it('should name the change it stops', () => {
      renderCancel()

      expect(
        screen.getByText(`The current rules still apply. The ${name} is cancelled once this transaction is executed.`),
      ).toBeInTheDocument()
      expect(screen.getByText(`Sign and execute the transaction to cancel the ${name}.`)).toBeInTheDocument()
      expect(screen.getByTestId(tagId)).toHaveTextContent(tag)
    })

    it('should show that it waits for signatures', () => {
      renderCancel()

      expect(screen.getByTestId('policy-status-cancel-pending')).toHaveTextContent('Pending · 1/2')
      expect(screen.getByText('Pending signatures')).toBeInTheDocument()
    })

    it('should let a signer review it', async () => {
      const onReviewTransaction = jest.fn()
      const { user } = renderCancel(onReviewTransaction)

      await user.click(screen.getByRole('button', { name: 'Review transaction' }))

      expect(onReviewTransaction).toHaveBeenCalledTimes(1)
    })
  })

  it('should offer no cancel of the cancel and no notice, when nothing else is known about its change', () => {
    renderQueued({
      policy: mockAllowlistCancel(mockAllowlistChangePending()),
      viewer: MOCK_VIEWERS.signer,
      onReviewTransaction: jest.fn(),
      onCancel: jest.fn(),
      onReject: jest.fn(),
    })

    expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
    expect(screen.queryByTestId('cancel-notice')).not.toBeInTheDocument()
  })

  it('should offer the transaction link to a signer who has already signed the cancel', () => {
    renderQueued({
      policy: mockAllowlistCancel(mockAllowlistChangePending()),
      viewer: MOCK_VIEWERS.signerWhoSigned,
      transactionLink: TRANSACTION_LINK,
    })

    expect(screen.getByRole('button', { name: 'Copy transaction link' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })

  it('should ask a viewer without a wallet to connect a signer', async () => {
    const onConnectWallet = jest.fn()
    const { user } = renderQueued({
      policy: mockAllowlistCancel(mockAllowlistChangePending()),
      viewer: MOCK_VIEWERS.disconnected,
      onConnectWallet,
    })

    await user.click(screen.getByRole('button', { name: 'Connect wallet' }))

    expect(onConnectWallet).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Connect a signer wallet of Treasury to sign.')).toBeInTheDocument()
  })

  it('should, when the cancel has every signature and is next in the queue, tell to execute it', () => {
    renderQueued({
      policy: mockAllowlistCancel(mockAllowlistChangePending(), {
        confirmationsSubmitted: 2,
        confirmationsRequired: 2,
      }),
      viewer: MOCK_VIEWERS.signer,
      onReviewTransaction: jest.fn(),
      isBehindLowerNonce: false,
    })

    expect(screen.getByText('Execute the transaction to cancel the edit.')).toBeInTheDocument()
    expect(screen.getByTestId('policy-status-cancel-ready-to-execute')).toHaveTextContent('Ready to execute')
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
  })

  it('should, when the fully signed cancel waits for a lower nonce, say so and disable Review transaction', () => {
    renderQueued({
      policy: mockAllowlistCancel(mockAllowlistChangePending(), {
        confirmationsSubmitted: 2,
        confirmationsRequired: 2,
      }),
      viewer: MOCK_VIEWERS.signer,
      onReviewTransaction: jest.fn(),
      isBehindLowerNonce: true,
    })

    expect(
      screen.getByText('First execute the transactions with a lower nonce in the queue of Treasury.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Transactions with a lower nonce must be executed first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
  })

  it.each([
    ['an edit', mockAllowlistChangePending(), 'The edit is cancelled. It can take a moment to show here.'],
    ['a removal', mockAllowlistRemovalScheduled(), 'The removal is cancelled. It can take a moment to show here.'],
  ])(
    'should, once the cancel of %s is executed, say the change is cancelled and offer no action',
    (_, change, line) => {
      renderQueued({
        policy: executedCancelOf(change),
        viewer: MOCK_VIEWERS.signer,
        transactionLink: TRANSACTION_LINK,
        onReviewTransaction: jest.fn(),
      })

      expect(screen.getByText('The transaction was executed.')).toBeInTheDocument()
      expect(screen.getByText(line)).toBeInTheDocument()
      expect(screen.getByTestId('policy-status-processing')).toHaveTextContent('Processing')
      expect(screen.queryByRole('button', { name: /Review transaction|Copy transaction link/ })).not.toBeInTheDocument()
    },
  )

  it('should, once the cancel was replaced, report it in red with no action', () => {
    renderQueued({
      policy: { ...mockAllowlistCancel(mockAllowlistChangePending()), status: 'failed' },
      viewer: MOCK_VIEWERS.signer,
      failureReason: 'replaced',
      onReviewTransaction: jest.fn(),
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Another transaction used this nonce, so this one can no longer be executed.',
    )
    expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
  })
})

describe('AllowlistDrawer on the row of a cancel that competes with the apply', () => {
  it('should, when the apply is queued at the nonce of the cancel, say that only one of the two can be executed', () => {
    const apply = queuedApplyAt(43)

    renderQueued({
      policy: mockAllowlistCancel(apply, { nonce: 43 }),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: apply },
      onOpenPolicy: jest.fn(),
      onReviewTransaction: jest.fn(),
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      /^Only one of the apply and the cancel can be executed\.$/,
    )
    expect(screen.queryByTestId('cancel-notice-link')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
  })

  it('should show no notice, when the apply is queued at another nonce and still waits for signatures', () => {
    const apply = queuedApplyAt(43, { confirmationsSubmitted: 1, confirmationsRequired: 2 })

    renderQueued({
      policy: mockAllowlistCancel(apply, { nonce: 44 }),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: apply, isApplyBehindLowerNonce: false },
    })

    expect(screen.queryByTestId('cancel-notice')).not.toBeInTheDocument()
  })

  it('should, when the apply has every signature and no lower nonce before it while the cancel waits for signatures, say the apply can still be executed first', () => {
    const apply = queuedApplyAt(43, { confirmationsSubmitted: 2, confirmationsRequired: 2 })

    renderQueued({
      policy: mockAllowlistCancel(apply, { nonce: 44, confirmationsSubmitted: 1, confirmationsRequired: 2 }),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: apply, isApplyBehindLowerNonce: false },
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      /^The apply can still be executed before this cancel has all its signatures\.$/,
    )
  })

  it('should, when that apply also shares the nonce of the cancel, say both', () => {
    const apply = queuedApplyAt(43, { confirmationsSubmitted: 2, confirmationsRequired: 2 })

    renderQueued({
      policy: mockAllowlistCancel(apply, { nonce: 43, confirmationsSubmitted: 1, confirmationsRequired: 2 }),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: apply, isApplyBehindLowerNonce: false },
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      'Only one of the apply and the cancel can be executed. The apply can still be executed before this cancel has all its signatures.',
    )
  })
})

describe('AllowlistDrawer on the row of a cancel whose change expired', () => {
  const EXPIRED_EDIT = withChangeRoot(mockExpiredRequestAllowlist('update'))
  const EXPIRED_NOTICE =
    'The edit expired and can no longer be applied. Signers can clean up this cancel: delete it, reject it on chain or replace it.'

  it('should say the change expired and let a signer reject the cancel beside its review', async () => {
    const onReject = jest.fn()
    const onReviewTransaction = jest.fn()
    const { user } = renderQueued({
      policy: mockAllowlistCancel(EXPIRED_EDIT),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: EXPIRED_EDIT },
      onReject,
      onReviewTransaction,
    })

    await user.click(screen.getByRole('button', { name: 'Reject transaction' }))
    await user.click(screen.getByRole('button', { name: 'Review transaction' }))

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(EXPIRED_NOTICE)
    expect(onReject).toHaveBeenCalledTimes(1)
    expect(onReviewTransaction).toHaveBeenCalledTimes(1)
  })

  it('should name the removal, when the expired change is a removal', () => {
    const removal = withChangeRoot(mockExpiredRequestAllowlist('remove'))

    renderQueued({
      policy: mockAllowlistCancel(removal),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: removal },
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(/^The removal expired and can no longer be applied\./)
  })

  it('should still let the fully signed cancel be executed, beside the reject', () => {
    renderQueued({
      policy: mockAllowlistCancel(EXPIRED_EDIT, { confirmationsSubmitted: 2, confirmationsRequired: 2 }),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: EXPIRED_EDIT },
      onReject: jest.fn(),
      onReviewTransaction: jest.fn(),
      isBehindLowerNonce: false,
    })

    expect(screen.getByText('Execute the transaction to cancel the edit.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
  })

  it('should let a proposer reject the cancel, beside the transaction link', () => {
    renderQueued({
      policy: mockAllowlistCancel(EXPIRED_EDIT),
      viewer: MOCK_VIEWERS.proposer,
      related: { cancelledChange: EXPIRED_EDIT },
      transactionLink: TRANSACTION_LINK,
      onReject: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Copy transaction link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
  })

  it('should offer the reject alone to a signer who has signed, while the link of the cancel is not known yet', () => {
    renderQueued({
      policy: mockAllowlistCancel(EXPIRED_EDIT),
      viewer: MOCK_VIEWERS.signerWhoSigned,
      related: { cancelledChange: EXPIRED_EDIT },
      onReject: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Copy transaction link' })).not.toBeInTheDocument()
  })

  it('should disable Reject transaction, when no reject flow is passed in', () => {
    renderQueued({
      policy: mockAllowlistCancel(EXPIRED_EDIT),
      viewer: MOCK_VIEWERS.signer,
      related: { cancelledChange: EXPIRED_EDIT },
      onReviewTransaction: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeDisabled()
  })

  it.each([
    ['a wallet that is neither a signer nor a proposer', MOCK_VIEWERS.nonSigner],
    ['a viewer without a wallet', MOCK_VIEWERS.disconnected],
  ])('should say the change expired but offer no reject to %s', (_, viewer) => {
    renderQueued({
      policy: mockAllowlistCancel(EXPIRED_EDIT),
      viewer,
      related: { cancelledChange: EXPIRED_EDIT },
      transactionLink: TRANSACTION_LINK,
      onReject: jest.fn(),
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(EXPIRED_NOTICE)
    expect(screen.queryByRole('button', { name: 'Reject transaction' })).not.toBeInTheDocument()
  })
})

describe('AllowlistDrawer on the row of a change with a queued cancel', () => {
  describe('when the change is ready to apply', () => {
    const renderReadyToApply = (handlers: Pick<ChangePanelProps, 'onApply' | 'onOpenPolicy'> = {}) => {
      const policy = withChangeRoot(mockReadyToApplyAllowlist('update'))

      return renderChange({
        policy,
        viewer: MOCK_VIEWERS.signer,
        related: { cancel: mockAllowlistCancel(policy) },
        onApply: jest.fn(),
        onOpenPolicy: jest.fn(),
        onCancel: jest.fn(),
        ...handlers,
      })
    }

    it('should still let a signer apply it', async () => {
      const onApply = jest.fn()
      const { user } = renderReadyToApply({ onApply })

      await user.click(screen.getByRole('button', { name: 'Review transaction' }))

      expect(onApply).toHaveBeenCalledTimes(1)
    })

    it('should say that any signer or proposer can apply it and that a cancel is queued', () => {
      renderReadyToApply()

      expect(screen.getByText('Any signer or proposer can start this transaction.')).toBeInTheDocument()
      expect(screen.getByTestId('cancel-notice')).toHaveTextContent('A cancel of this edit is queued. View cancel')
    })

    it('should open the row of the cancel, when View cancel is clicked', async () => {
      const onOpenPolicy = jest.fn()
      const { user } = renderReadyToApply({ onOpenPolicy })

      await user.click(screen.getByTestId('cancel-notice-link'))

      expect(onOpenPolicy).toHaveBeenCalledWith(expect.objectContaining({ step: 'cancel' }))
    })

    it('should offer no second cancel', () => {
      renderReadyToApply()

      expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
    })
  })

  it('should, when no wallet is connected and the change is ready to apply, ask for one to apply it only', () => {
    const policy = withChangeRoot(mockReadyToApplyAllowlist('update'))

    renderChange({
      policy,
      viewer: MOCK_VIEWERS.disconnected,
      related: { cancel: mockAllowlistCancel(policy) },
      onOpenPolicy: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Connect wallet' })).toBeEnabled()
    expect(screen.getByText('Connect a signer or proposer wallet to apply this change.')).toBeInTheDocument()
    expect(screen.getByTestId('cancel-notice-link')).toHaveTextContent('View cancel')
  })

  it.each([
    ['an edit', mockAllowlistChangePending(), 'A cancel of this edit is queued.'],
    ['a removal', mockAllowlistRemovalScheduled(), 'A cancel of this removal is queued.'],
  ])('should, while %s waits out the delay, say its cancel is queued and offer no second cancel', (_, change, line) => {
    const policy = withChangeRoot(change)

    renderChange({
      policy,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: mockAllowlistCancel(policy) },
      onOpenPolicy: jest.fn(),
      onCancel: jest.fn(),
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(line)
    expect(screen.getByRole('button', { name: /^Apply in / })).toBeDisabled()
    expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
  })

  it('should show the notice without a link, when no panel of the cancel can be opened', () => {
    const policy = withChangeRoot(mockAllowlistChangePending())

    renderChange({ policy, viewer: MOCK_VIEWERS.signer, related: { cancel: mockAllowlistCancel(policy) } })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(/^A cancel of this edit is queued\.$/)
    expect(screen.queryByTestId('cancel-notice-link')).not.toBeInTheDocument()
  })

  describe('when the apply is queued at another nonce than the cancel', () => {
    const APPLY_NONCE = 43
    const CANCEL_NONCE = 44
    const renderQueuedApply = (handlers: Pick<QueuedPanelProps, 'onReviewTransaction' | 'onOpenPolicy'> = {}) => {
      const apply = queuedApplyAt(APPLY_NONCE)

      return renderQueued({
        policy: apply,
        viewer: MOCK_VIEWERS.signer,
        related: { cancel: mockAllowlistCancel(apply, { nonce: CANCEL_NONCE }) },
        onReviewTransaction: jest.fn(),
        onOpenPolicy: jest.fn(),
        onCancel: jest.fn(),
        ...handlers,
      })
    }

    it('should keep the review of the apply', async () => {
      const onReviewTransaction = jest.fn()
      const { user } = renderQueuedApply({ onReviewTransaction })

      await user.click(screen.getByRole('button', { name: 'Review transaction' }))

      expect(onReviewTransaction).toHaveBeenCalledTimes(1)
    })

    it('should say only that a cancel is queued', () => {
      renderQueuedApply()

      expect(screen.getByTestId('cancel-notice')).toHaveTextContent(/^A cancel of this edit is queued\. View cancel$/)
    })

    it('should open the row of the cancel, when View cancel is clicked', async () => {
      const onOpenPolicy = jest.fn()
      const { user } = renderQueuedApply({ onOpenPolicy })

      await user.click(screen.getByRole('button', { name: 'View cancel' }))

      expect(onOpenPolicy).toHaveBeenCalledWith(expect.objectContaining({ step: 'cancel' }))
    })

    it('should offer no second cancel', () => {
      renderQueuedApply()

      expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
    })
  })

  it('should, when the apply is queued at the nonce of the cancel, add that only one of the two can be executed', () => {
    const apply = queuedApplyAt(43)

    renderQueued({
      policy: apply,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: mockAllowlistCancel(apply, { nonce: 43 }) },
      onReviewTransaction: jest.fn(),
      onOpenPolicy: jest.fn(),
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      'A cancel of this edit is queued. Only one of the apply and the cancel can be executed. View cancel',
    )
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
  })

  it('should, when the cancel failed, offer the cancel of a ready change again and show no notice', () => {
    const policy = withChangeRoot(mockReadyToApplyAllowlist('update'))

    renderChange({
      policy,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: { ...mockAllowlistCancel(policy), status: 'failed' } },
      onApply: jest.fn(),
      onOpenPolicy: jest.fn(),
      onCancel: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Cancel edit' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
    expect(screen.queryByTestId('cancel-notice')).not.toBeInTheDocument()
  })
})

describe('AllowlistDrawer on the row of a change whose cancel is executed', () => {
  it('should disable the apply of a ready change and say the cancel is executed', () => {
    const policy = withChangeRoot(mockReadyToApplyAllowlist('update'))

    renderChange({
      policy,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: executedCancelOf(policy) },
      onApply: jest.fn(),
      onOpenPolicy: jest.fn(),
      onCancel: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      'The cancel of this edit is executed, so it can no longer be applied. It can take a moment to show here. View cancel',
    )
    expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
    expect(screen.queryByText(/^Any signer or proposer can/)).not.toBeInTheDocument()
  })

  it('should disable the review of a queued apply and no longer tell to sign it', () => {
    const apply = withChangeRoot(mockPendingAllowlist({ operation: 'remove', step: 'apply', expiresAt: undefined }))

    renderQueued({
      policy: apply,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: executedCancelOf(apply) },
      onReviewTransaction: jest.fn(),
      onOpenPolicy: jest.fn(),
      onCancel: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeDisabled()
    expect(screen.getByTestId('cancel-notice')).toHaveTextContent(
      'The cancel of this removal is executed, so it can no longer be applied. It can take a moment to show here.',
    )
    expect(screen.queryByText(/^Sign and execute the transaction/)).not.toBeInTheDocument()
    expect(screen.queryByTestId('cancel-change')).not.toBeInTheDocument()
  })
})

describe('AllowlistDrawer on an expired change', () => {
  const QUEUED_APPLY = { hasQueuedApply: true }

  describe.each([
    ['an edit', 'update', 'Your changes expired', 'To change the rules, edit the allowlist again.'],
    ['a removal', 'remove', 'Your removal expired', 'To remove the allowlist, request the removal again.'],
  ] as const)('when %s expired and nothing of it is left in the queue', (_, operation, title, helper) => {
    const renderExpired = (onDiscard = jest.fn()) =>
      renderChange({
        policy: mockExpiredRequestAllowlist(operation),
        viewer: MOCK_VIEWERS.signer,
        related: { hasQueuedApply: false },
        onReject: jest.fn(),
        onCancel: jest.fn(),
        onDiscard,
      })

    it('should show it as expired and say how to go on', () => {
      renderExpired()

      expect(screen.getByRole('alert')).toHaveTextContent(title)
      expect(screen.getByTestId('allowlist-status-tags')).toHaveTextContent('Expired')
      expect(screen.getByText(helper)).toBeInTheDocument()
    })

    it('should offer no other action than the discard', () => {
      renderExpired()

      expect(screen.queryByRole('button', { name: /Reject|Cancel|Apply|Review|Connect/ })).not.toBeInTheDocument()
    })

    it('should let the viewer discard it', async () => {
      const onDiscard = jest.fn()
      const { user } = renderExpired(onDiscard)

      await user.click(screen.getByRole('button', { name: 'Discard' }))

      expect(onDiscard).toHaveBeenCalledTimes(1)
    })
  })

  it('should, when its apply is still queued, ask a signer to reject it to clean up the queue', async () => {
    const onReject = jest.fn()
    const { user } = renderChange({
      policy: mockExpiredRequestAllowlist('update'),
      viewer: MOCK_VIEWERS.signer,
      related: QUEUED_APPLY,
      onReject,
    })

    await user.click(screen.getByRole('button', { name: 'Reject transaction' }))

    expect(onReject).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText(
        'The apply transaction is still in the queue and can no longer be executed. Reject it to clean up the queue.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Discard' })).not.toBeInTheDocument()
  })

  it('should let a proposer reject the queued apply', () => {
    renderChange({
      policy: mockExpiredRequestAllowlist('update'),
      viewer: MOCK_VIEWERS.proposer,
      related: QUEUED_APPLY,
      onReject: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
  })

  it('should, when the plan of the Workspace does not include policies, still let a signer reject the queued apply', () => {
    renderChange({
      policy: mockExpiredRequestAllowlist('update'),
      viewer: MOCK_VIEWERS.signer,
      related: QUEUED_APPLY,
      onReject: jest.fn(),
      isLocked: true,
    })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeEnabled()
  })

  it('should, when the plan of the Workspace does not include policies and an apply is queued, still let a signer review it', () => {
    renderQueued({
      policy: queuedApplyAt(7),
      viewer: MOCK_VIEWERS.signer,
      onReviewTransaction: jest.fn(),
      isBehindLowerNonce: false,
      isLocked: true,
    })

    expect(screen.getByRole('button', { name: 'Review transaction' })).toBeEnabled()
  })

  it('should, when no wallet is connected, ask for one to reject the queued apply', async () => {
    const onConnectWallet = jest.fn()
    const { user } = renderChange({
      policy: mockExpiredRequestAllowlist('update'),
      viewer: MOCK_VIEWERS.disconnected,
      related: QUEUED_APPLY,
      onReject: jest.fn(),
      onConnectWallet,
    })

    await user.click(screen.getByRole('button', { name: 'Connect wallet' }))

    expect(onConnectWallet).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText(
        'The apply transaction is still in the queue. Connect a signer or proposer wallet to reject it.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reject transaction' })).not.toBeInTheDocument()
  })

  it('should disable Reject transaction and say who can, when the wallet is neither a signer nor a proposer', () => {
    renderChange({
      policy: mockExpiredRequestAllowlist('update'),
      viewer: MOCK_VIEWERS.nonSigner,
      related: QUEUED_APPLY,
      onReject: jest.fn(),
    })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeDisabled()
    expect(
      screen.getByText(
        'The apply transaction is still in the queue. Only signers and proposers of this Safe account can reject it.',
      ),
    ).toBeInTheDocument()
  })

  it('should disable Reject transaction, when no reject flow is passed in', () => {
    renderChange({ policy: mockExpiredRequestAllowlist('update'), viewer: MOCK_VIEWERS.signer, related: QUEUED_APPLY })

    expect(screen.getByRole('button', { name: 'Reject transaction' })).toBeDisabled()
  })

  it('should link to the queued cancel of the expired change, and disable Discard until the cancel is cleaned up', () => {
    const policy = withChangeRoot(mockExpiredRequestAllowlist('update'))

    renderChange({
      policy,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: mockAllowlistCancel(policy) },
      onOpenPolicy: jest.fn(),
      onDiscard: jest.fn(),
    })

    expect(screen.getByTestId('cancel-notice')).toHaveTextContent('A cancel of this edit is queued. View cancel')
    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
    expect(
      screen.getByText('A cancel of this change is still in the queue. Clean it up before you discard the change.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Reject|Apply|Review/ })).not.toBeInTheDocument()
  })

  it('should, when the plan of the Workspace does not include policies and a cancel of the expired change is queued, keep saying to clean up the cancel', () => {
    const policy = withChangeRoot(mockExpiredRequestAllowlist('update'))

    renderChange({
      policy,
      viewer: MOCK_VIEWERS.signer,
      related: { cancel: mockAllowlistCancel(policy) },
      onOpenPolicy: jest.fn(),
      onDiscard: jest.fn(),
      isLocked: true,
    })

    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
    expect(
      screen.getByText('A cancel of this change is still in the queue. Clean it up before you discard the change.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Upgrade to Business to discard this request.')).not.toBeInTheDocument()
  })
})
