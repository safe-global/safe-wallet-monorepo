import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { MOCK_ADDRESSES, MOCK_SAFE_NAME, MOCK_SAFES, MOCK_VIEWERS } from '../../../public/utils/policies'
import {
  mockActivatingAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockCgwAllowlist,
  mockCgwUncoveredAllowlist,
  mockCgwModuleGuardOnlyAllowlist,
  mockExpiredPendingAllowlist,
  mockExpiredRequestAllowlist,
  mockFailedAllowlist,
  mockReadyToApplyAllowlist,
  mockFullySignedPendingAllowlist,
  mockPendingAllowlist,
  mockPendingAllowlistEdit,
  mockPendingAllowlistRemoval,
  mockPendingAllowlistUpdate,
  mockProcessingAllowlist,
  mockUnenforcedAllowlist,
  withChangeRoot,
} from '../../../public/utils/allowlistPolicies'
import { createMockStory } from '@/stories/mocks/createMockStory'
import AllowlistDrawer from './AllowlistDrawer'

const SAFE_TX_HASH = `0x${'4b7e'.repeat(16)}`

const PENDING_ARGS = {
  safe: { address: MOCK_SAFES.payroll.address, name: 'Payroll' },
  transactionLink: 'https://app.safe.global/transactions/tx?id=0x4b7e&safe=matic:0x1F25',
  onReviewTransaction: fn(),
}

const SIGNATURES = { threshold: 2, owners: 3 }

const CANCEL_ARGS = { transactionLink: PENDING_ARGS.transactionLink, onReviewTransaction: fn() }

const SCHEDULED_EDIT = withChangeRoot(mockAllowlistChangePending())
const READY_EDIT = withChangeRoot(mockReadyToApplyAllowlist('update'))
const EXPIRED_EDIT = withChangeRoot(mockExpiredRequestAllowlist('update'))
const QUEUED_EDIT_APPLY = withChangeRoot(mockPendingAllowlist({ operation: 'update', step: 'apply' }))
const FULLY_SIGNED_EDIT_APPLY = { ...QUEUED_EDIT_APPLY, confirmationsSubmitted: 2 }

// The drawer derives the explorer link from chain config, so the stories need the chains endpoint.
const setup = createMockStory({ layout: 'none' })

const meta = {
  title: 'Features/Spaces/Policies/AllowlistDrawer',
  component: AllowlistDrawer,
  tags: ['autodocs', 'skip-visual-test'],
  parameters: { ...setup.parameters, layout: 'fullscreen' },
  decorators: [setup.decorator],
  args: {
    open: true,
    onClose: fn(),
    safe: { address: MOCK_SAFES.treasury.address, name: MOCK_SAFE_NAME },
    overview: { lastUpdated: 'Oct 12, 2026 · 13:02 UTC', enforcedBy: 'Safe policy contract' },
    names: { [MOCK_ADDRESSES.alice]: 'Alice Contractor', [MOCK_ADDRESSES.bob]: 'Bob Supplier' },
    onEdit: fn(),
    onRemove: fn(),
    onRemoveGuard: fn(),
    onApply: fn(),
    onDiscard: fn(),
    onReject: fn(),
    onOpenPolicy: fn(),
    onCancel: fn(),
    onConnectWallet: fn(),
    policy: mockCgwAllowlist(),
    viewer: MOCK_VIEWERS.signer,
  },
} satisfies Meta<typeof AllowlistDrawer>

export default meta
type Story = StoryObj<typeof meta>

export const ActiveSigner: Story = {}

export const ActiveJustActivated: Story = { args: { justActivated: true } }

/** The guard holds only the transaction slot: Remove is the way out. */
export const PartlyEnabled: Story = { args: { policy: mockCgwUncoveredAllowlist() } }

export const PartlyEnabledSpendingLimitsNotCovered: Story = {
  args: { policy: mockCgwUncoveredAllowlist(), uncoveredSpendingLimitCount: 2 },
}

export const PartlyEnabledWithQueuedGuardChange: Story = {
  args: { policy: mockCgwUncoveredAllowlist(), changeBlock: { reason: 'guard-queued', safeTxHash: SAFE_TX_HASH } },
}

export const PartlyEnabledNotASigner: Story = {
  args: { policy: mockCgwUncoveredAllowlist(), viewer: MOCK_VIEWERS.nonSigner },
}

export const ActiveNoWallet: Story = { args: { viewer: MOCK_VIEWERS.disconnected } }

/** The rules in force, while the row of an edit or a removal of them stands beside them in the table. */
export const ActiveWithChangeInProgress: Story = { args: { changeBlock: { reason: 'requested' } } }

/** The Safe's queue holds a transaction that requests, applies or cancels a change of the allowlist. */
export const ActiveWithQueuedTransaction: Story = {
  args: { changeBlock: { reason: 'queued', safeTxHash: SAFE_TX_HASH } },
}
export const ActiveWithQueuedGuardChange: Story = {
  args: { changeBlock: { reason: 'guard-queued', safeTxHash: SAFE_TX_HASH } },
}
export const ActiveQueueCheckFailed: Story = { args: { changeBlock: { reason: 'failed', retry: fn() } } }
export const ReadyToApplyWithQueuedGuardChange: Story = {
  args: {
    policy: mockReadyToApplyAllowlist('update'),
    changeBlock: { reason: 'guard-queued', safeTxHash: SAFE_TX_HASH },
  },
}

export const ActiveNotASigner: Story = { args: { viewer: MOCK_VIEWERS.nonSigner } }

export const ActiveLocked: Story = { args: { isLocked: true } }

export const PendingNotSigned: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlist(), viewer: MOCK_VIEWERS.signer },
}

export const PendingAlreadySigned: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlist(), viewer: MOCK_VIEWERS.signerWhoSigned },
}

export const PendingNoWallet: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlist(), viewer: MOCK_VIEWERS.disconnected },
}

export const PendingNotASigner: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlist(), viewer: MOCK_VIEWERS.nonSigner },
}

export const PendingFullySigned: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockFullySignedPendingAllowlist(),
    viewer: MOCK_VIEWERS.nonSigner,
    isBehindLowerNonce: false,
  },
}

/** Every signature is in, but a transaction with a lower nonce has to execute first, from the Safe's queue. */
export const PendingBehindLowerNonce: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockPendingAllowlist({ appliesOnExecution: true, confirmationsSubmitted: 2 }),
    viewer: MOCK_VIEWERS.signer,
    isBehindLowerNonce: true,
  },
}

/** Every signature is in, but the Safe's nonce is still loading, so it is not known yet whether a lower nonce goes first. */
export const PendingCheckingNonce: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockFullySignedPendingAllowlist(),
    viewer: MOCK_VIEWERS.signer,
    isBehindLowerNonce: 'loading',
  },
}

/** Every signature is in, but the Safe's nonce failed to load. */
export const PendingNonceCheckFailed: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockFullySignedPendingAllowlist(),
    viewer: MOCK_VIEWERS.signer,
    isBehindLowerNonce: 'failed',
  },
}

export const PendingUpdate: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlistUpdate(), viewer: MOCK_VIEWERS.signer },
}

export const PendingEdit: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlistEdit(), viewer: MOCK_VIEWERS.signer },
}

export const PendingRemoval: Story = {
  args: { ...PENDING_ARGS, policy: mockPendingAllowlistRemoval(), viewer: MOCK_VIEWERS.signer },
}

export const PendingExecuted: Story = {
  args: { ...PENDING_ARGS, policy: mockProcessingAllowlist(), viewer: MOCK_VIEWERS.signer },
}

export const PendingFailed: Story = {
  args: { ...PENDING_ARGS, policy: mockFailedAllowlist(), viewer: MOCK_VIEWERS.signer },
}

export const PendingReplaced: Story = {
  args: { ...PENDING_ARGS, policy: mockFailedAllowlist(), viewer: MOCK_VIEWERS.signer, failureReason: 'replaced' },
}

export const PendingDeleted: Story = {
  args: { ...PENDING_ARGS, policy: mockFailedAllowlist(), viewer: MOCK_VIEWERS.signer, failureReason: 'deleted' },
}

export const PendingExpired: Story = {
  args: { ...PENDING_ARGS, policy: mockExpiredPendingAllowlist(), viewer: MOCK_VIEWERS.signer },
}

/** A first allowlist waits out the guard's delay; its apply button stays disabled until then. */
export const Activating: Story = { args: { policy: mockActivatingAllowlist() } }

/** The guard holds only the module slot: Remove is the way out, as the rules have to go before the guard. */
export const PartlyEnabledModuleGuardOnly: Story = { args: { policy: mockCgwModuleGuardOnlyAllowlist() } }

/** No slot holds the guard. */
export const GuardRemoved: Story = { args: { policy: mockUnenforcedAllowlist() } }

/** An executed edit waits out the delay before a second transaction can apply it. */
export const ChangePending: Story = { args: { policy: mockAllowlistChangePending() } }

/** An executed removal waits out the delay; the allowlist stays active until it is applied. */
export const RemovalPending: Story = { args: { policy: mockAllowlistRemovalScheduled() } }

/** With no wallet, the cancel's place offers to connect one. */
export const ChangePendingNoWallet: Story = {
  args: { policy: mockAllowlistChangePending(), viewer: MOCK_VIEWERS.disconnected },
}

export const ChangePendingProposer: Story = {
  args: { policy: mockAllowlistChangePending(), viewer: MOCK_VIEWERS.proposer },
}

/** A wallet that is neither a signer nor a proposer can't start the cancel, and the panel says why. */
export const ChangePendingNotASigner: Story = {
  args: { policy: mockAllowlistChangePending(), viewer: MOCK_VIEWERS.nonSigner },
}

/** The plan does not include policies: the cancel is disabled, with the upgrade line next to it. */
export const ChangePendingLocked: Story = { args: { policy: mockAllowlistChangePending(), isLocked: true } }

export const RemovalPendingLocked: Story = { args: { policy: mockAllowlistRemovalScheduled(), isLocked: true } }

/** The apply of an edit is queued: the change can still be cancelled, at the apply's nonce. */
export const ApplyQueued: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockPendingAllowlist({ operation: 'update', step: 'apply' }),
    viewer: MOCK_VIEWERS.signer,
  },
}

/** A proposer can't sign the queued apply of a removal, but can start its cancel. */
export const RemovalApplyQueuedProposer: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockPendingAllowlist({ operation: 'remove', step: 'apply' }),
    viewer: MOCK_VIEWERS.proposer,
  },
}

/** The removal is applied, so no rule is left: Remove guard takes the guard off and unlocks the Safe. */
export const AwaitingGuardRemoval: Story = { args: { policy: mockAllowlistAwaitingGuardRemoval() } }

/** The guard was only in the module slot, so it blocks modules and not the owners. */
export const AwaitingGuardRemovalModuleGuardOnly: Story = {
  args: { policy: mockAllowlistAwaitingGuardRemoval({ enabled: false, missingGuardSlot: 'transaction' }) },
}

/** Another guard sits in the module slot, which Remove guard would clear too: the button is disabled and says why. */
export const AwaitingGuardRemovalOtherGuard: Story = {
  args: { policy: mockAllowlistAwaitingGuardRemoval(), guardRemovalCheck: 'other-module-guard' },
}

export const AwaitingGuardRemovalCheckingGuards: Story = {
  args: { policy: mockAllowlistAwaitingGuardRemoval(), guardRemovalCheck: 'loading' },
}

export const AwaitingGuardRemovalGuardCheckFailed: Story = {
  args: { policy: mockAllowlistAwaitingGuardRemoval(), guardRemovalCheck: 'failed' },
}

export const AwaitingGuardRemovalNotASigner: Story = {
  args: { policy: mockAllowlistAwaitingGuardRemoval(), viewer: MOCK_VIEWERS.nonSigner },
}

export const AwaitingGuardRemovalLocked: Story = {
  args: { policy: mockAllowlistAwaitingGuardRemoval(), isLocked: true },
}

export const FailedSetup: Story = { args: { ...PENDING_ARGS, policy: mockFailedAllowlist() } }

export const UnnamedRecipients: Story = { args: { names: undefined, safe: { address: MOCK_SAFES.treasury.address } } }

/** The delay is over: Review transaction opens the apply flow, the second signing round. */
export const ReadyToApply: Story = { args: { policy: mockReadyToApplyAllowlist(), signatures: SIGNATURES } }

export const ReadyToApplyNotASigner: Story = {
  args: { policy: mockReadyToApplyAllowlist(), signatures: SIGNATURES, viewer: MOCK_VIEWERS.nonSigner },
}

export const ReadyToApplyNoWallet: Story = {
  args: { policy: mockReadyToApplyAllowlist(), signatures: SIGNATURES, viewer: MOCK_VIEWERS.disconnected },
}

export const ReadyToApplyChange: Story = {
  args: { policy: mockReadyToApplyAllowlist('update'), signatures: SIGNATURES },
}

/** With no wallet, one line says that connecting one allows both the apply and the cancel. */
export const ReadyToApplyChangeNoWallet: Story = {
  args: { policy: mockReadyToApplyAllowlist('update'), signatures: SIGNATURES, viewer: MOCK_VIEWERS.disconnected },
}

export const ReadyToApplyChangeLocked: Story = {
  args: { policy: mockReadyToApplyAllowlist('update'), signatures: SIGNATURES, isLocked: true },
}

/** The Safe's setup has not loaded, so the banner cannot count the signatures yet. */
export const ReadyToApplySignaturesLoading: Story = { args: { policy: mockReadyToApplyAllowlist() } }

/** Nobody applied the first setup before its window closed: it can only be discarded. Same for an edit or removal. */
export const ExpiredRequest: Story = { args: { policy: mockExpiredRequestAllowlist() } }

export const ExpiredRequestLocked: Story = { args: { policy: mockExpiredRequestAllowlist(), isLocked: true } }

export const ExpiredRequestChange: Story = { args: { policy: mockExpiredRequestAllowlist('update') } }

/** The removal was not applied in time, so the rules in force stay, none of them marked as removed. */
export const ExpiredRemoval: Story = { args: { policy: mockExpiredRequestAllowlist('remove') } }

/** The cancel of an edit has a row of its own: it is signed and executed like any queued transaction. */
export const CancelQueued: Story = {
  args: { ...CANCEL_ARGS, policy: mockAllowlistCancel(SCHEDULED_EDIT), related: { cancelledChange: SCHEDULED_EDIT } },
}

export const RemovalCancelQueued: Story = {
  args: { ...CANCEL_ARGS, policy: mockAllowlistCancel(withChangeRoot(mockAllowlistRemovalScheduled())) },
}

export const CancelQueuedFullySigned: Story = {
  args: {
    ...CANCEL_ARGS,
    policy: mockAllowlistCancel(READY_EDIT, { confirmationsSubmitted: 2 }),
    related: { cancelledChange: READY_EDIT },
    isBehindLowerNonce: false,
  },
}

/** Every signature is in, but a transaction with a lower nonce has to execute first, from the Safe's queue. */
export const CancelQueuedBehindLowerNonce: Story = {
  args: {
    ...CANCEL_ARGS,
    policy: mockAllowlistCancel(READY_EDIT, { confirmationsSubmitted: 2 }),
    related: { cancelledChange: READY_EDIT },
    isBehindLowerNonce: true,
  },
}

/** The cancel took the nonce of the queued apply, so executing one of them replaces the other. */
export const CancelQueuedAtApplyNonce: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockAllowlistCancel(QUEUED_EDIT_APPLY, { nonce: QUEUED_EDIT_APPLY.nonce }),
    related: { cancelledChange: QUEUED_EDIT_APPLY },
  },
}

/** The apply has every signature and is next in the queue, while the cancel still collects its own. */
export const CancelQueuedApplyCanRunFirst: Story = {
  args: {
    ...PENDING_ARGS,
    policy: mockAllowlistCancel(FULLY_SIGNED_EDIT_APPLY),
    related: { cancelledChange: FULLY_SIGNED_EDIT_APPLY, isApplyBehindLowerNonce: false },
  },
}

/** The edit expired before the cancel executed: the cancel stops nothing, so a signer can reject it. */
export const CancelQueuedOfExpiredChange: Story = {
  args: { ...CANCEL_ARGS, policy: mockAllowlistCancel(EXPIRED_EDIT), related: { cancelledChange: EXPIRED_EDIT } },
}

/** The cancel is executed, and CGW still serves the change it stopped. */
export const CancelExecuted: Story = {
  args: {
    ...CANCEL_ARGS,
    policy: { ...mockAllowlistCancel(READY_EDIT, { confirmationsSubmitted: 2 }), status: 'activating' },
    related: { cancelledChange: READY_EDIT },
  },
}

/** A cancel is queued for the edit: the panel links to its row in place of offering a second cancel. */
export const ReadyToApplyChangeCancelQueued: Story = {
  args: { policy: READY_EDIT, signatures: SIGNATURES, related: { cancel: mockAllowlistCancel(READY_EDIT) } },
}

/** The apply and the cancel of the edit are queued at the same nonce. */
export const ApplyQueuedCancelQueuedAtSameNonce: Story = {
  args: {
    ...PENDING_ARGS,
    policy: QUEUED_EDIT_APPLY,
    related: { cancel: mockAllowlistCancel(QUEUED_EDIT_APPLY, { nonce: QUEUED_EDIT_APPLY.nonce }) },
  },
}

/** The cancel is executed, so the edit can no longer be applied: the apply is disabled until CGW takes the row away. */
export const ReadyToApplyChangeCancelExecuted: Story = {
  args: {
    policy: READY_EDIT,
    signatures: SIGNATURES,
    related: { cancel: { ...mockAllowlistCancel(READY_EDIT, { confirmationsSubmitted: 2 }), status: 'activating' } },
  },
}

/** A cancel of the expired edit is still queued: Discard waits until the cancel is cleaned up from its own row. */
export const ExpiredRequestChangeCancelQueued: Story = {
  args: { policy: EXPIRED_EDIT, related: { cancel: mockAllowlistCancel(EXPIRED_EDIT) } },
}

/** The apply of the expired edit is still in the Safe's queue: the reject flow of the Safe cleans it up. */
export const ExpiredRequestChangeApplyQueued: Story = {
  args: { policy: EXPIRED_EDIT, related: { hasQueuedApply: true } },
}

export const ExpiredRequestChangeApplyQueuedNoWallet: Story = {
  args: { policy: EXPIRED_EDIT, related: { hasQueuedApply: true }, viewer: MOCK_VIEWERS.disconnected },
}
