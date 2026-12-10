import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { MOCK_ADDRESSES, MOCK_SAFE_NAME, MOCK_SAFES, MOCK_VIEWERS } from '../../../public/utils/policies'
import {
  mockActivatingAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockCgwAllowlist,
  mockCgwUncoveredAllowlist,
  mockCgwUnenforcedAllowlist,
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
} from '../../../public/utils/allowlistPolicies'
import { createMockStory } from '@/stories/mocks/createMockStory'
import AllowlistDrawer from './AllowlistDrawer'

const PENDING_ARGS = {
  safe: { address: MOCK_SAFES.payroll.address, name: 'Payroll' },
  transactionLink: 'https://app.safe.global/transactions/tx?id=0x4b7e&safe=matic:0x1F25',
  onReviewTransaction: fn(),
}

const SIGNATURES = { threshold: 2, owners: 3 }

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
    onRequestAgain: fn(),
    onConnectWallet: fn(),
    policy: mockCgwAllowlist(),
    viewer: MOCK_VIEWERS.signer,
  },
} satisfies Meta<typeof AllowlistDrawer>

export default meta
type Story = StoryObj<typeof meta>

export const ActiveSigner: Story = {}

export const ActiveJustActivated: Story = { args: { justActivated: true } }

export const ActiveSpendingLimitsNotCovered: Story = {
  args: { policy: mockCgwUncoveredAllowlist(), uncoveredSpendingLimitCount: 2 },
}

export const ActiveOneSpendingLimitNotCovered: Story = {
  args: { policy: mockCgwUncoveredAllowlist(), uncoveredSpendingLimitCount: 1 },
}

export const ActiveNoWallet: Story = { args: { viewer: MOCK_VIEWERS.disconnected } }

/** The rules in force, while the row of an edit or a removal of them stands beside them in the table. */
export const ActiveWithChangeInProgress: Story = { args: { isChangeInProgress: true } }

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

export const Unenforced: Story = { args: { policy: mockCgwUnenforcedAllowlist() } }

/** An executed edit waits out the delay before a second transaction can apply it. */
export const ChangePending: Story = { args: { policy: mockAllowlistChangePending() } }

/** An executed removal waits out the delay; the allowlist stays active until it is applied. */
export const RemovalPending: Story = { args: { policy: mockAllowlistRemovalScheduled() } }

/** The removal is applied, so no rule is left: Remove guard takes the guard off and unlocks the Safe. */
export const AwaitingGuardRemoval: Story = { args: { policy: mockAllowlistAwaitingGuardRemoval() } }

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

export const ReadyToApplyChangeLocked: Story = {
  args: { policy: mockReadyToApplyAllowlist('update'), signatures: SIGNATURES, isLocked: true },
}

/** The Safe's setup has not loaded, so the banner cannot count the signatures yet. */
export const ReadyToApplySignaturesLoading: Story = { args: { policy: mockReadyToApplyAllowlist() } }

/** Nobody applied the request before its window closed. */
export const ExpiredRequest: Story = { args: { policy: mockExpiredRequestAllowlist() } }

export const ExpiredRequestChange: Story = { args: { policy: mockExpiredRequestAllowlist('update') } }

/** The removal was not applied in time, so the rules in force stay, none of them marked as removed. */
export const ExpiredRemoval: Story = { args: { policy: mockExpiredRequestAllowlist('remove') } }

const settled = (
  operation: 'update' | 'remove',
  closedAs: 'applied' | 'cancelled',
): ReturnType<typeof mockExpiredRequestAllowlist> => {
  const row = mockExpiredRequestAllowlist(operation)
  return { ...row, scheduledChange: { ...row.scheduledChange!, expiresAt: undefined, closedAs } }
}

/** The request was applied: the row stays as its record. */
export const AppliedRequest: Story = { args: { policy: settled('update', 'applied') } }

export const CancelledRequest: Story = { args: { policy: settled('update', 'cancelled') } }

/** A cancelled removal keeps the rules in force, none of them marked as removed. */
export const CancelledRemoval: Story = { args: { policy: settled('remove', 'cancelled') } }

export const PendingRejected: Story = {
  args: { ...PENDING_ARGS, policy: { ...mockFailedAllowlist(), closedAs: 'rejected' }, viewer: MOCK_VIEWERS.signer },
}
