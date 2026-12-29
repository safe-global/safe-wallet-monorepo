import { DISCARD_AFTER_CANCEL_HELPER } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import { MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockExpiredPendingAllowlist,
  mockExpiredRequestAllowlist,
  mockPendingAllowlist,
  mockProcessingAllowlist,
  mockReadyToApplyAllowlist,
  mockUnenforcedAllowlist,
  withChangeRoot,
} from '../../../../public/utils/allowlistPolicies'
import type { AllowlistCancelRow } from '../../utils/allowlistCancel'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import { resolveAllowlistDrawerState, type AllowlistDrawerPolicy, type LowerNonceCheck } from '../resolveState'
import { withRelatedTransactions, type RelatedTransactions } from '../relatedTransactions'

const UNKNOWN_PROPOSER = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

const queuedApply = (operation: 'update' | 'remove', overrides: Parameters<typeof mockPendingAllowlist>[0] = {}) =>
  withChangeRoot(mockPendingAllowlist({ operation, step: 'apply', expiresAt: undefined, ...overrides }))

const executed = (cancel: AllowlistCancelRow): AllowlistCancelRow => ({ ...cancel, status: 'activating' })

const failed = (cancel: AllowlistCancelRow): AllowlistCancelRow => ({ ...cancel, status: 'failed' })

type Panel = {
  policy: AllowlistDrawerPolicy
  viewer?: Viewer
  related: RelatedTransactions
  isBehindLowerNonce?: LowerNonceCheck
}

const panelOf = ({ policy, viewer = MOCK_VIEWERS.signer, related, isBehindLowerNonce }: Panel) => {
  const now = Date.now()
  const own = resolveAllowlistDrawerState(policy, viewer, 'Treasury', undefined, now, '1 minute', isBehindLowerNonce)

  return { own, state: withRelatedTransactions(own, policy, viewer, related, now) }
}

type CancelPanel = Pick<Panel, 'viewer'> & {
  cancel?: AllowlistCancelRow
  isApplyBehindLowerNonce?: LowerNonceCheck
}

const cancelPanelOf = (
  cancelledChange: AllowlistRow | undefined,
  { cancel, viewer, isApplyBehindLowerNonce }: CancelPanel = {},
) =>
  panelOf({
    policy: cancel ?? mockAllowlistCancel(cancelledChange ?? mockAllowlistChangePending()),
    viewer,
    related: { cancelledChange, isApplyBehindLowerNonce },
  })

describe('withRelatedTransactions on the panel of a cancel', () => {
  it('should, when the row of the change it stops has left the table, leave the panel as it is', () => {
    const { own, state } = cancelPanelOf(undefined)

    expect(state).toBe(own)
  })

  it.each([
    ['waits out the delay', withChangeRoot(mockAllowlistChangePending())],
    ['is ready to apply', withChangeRoot(mockReadyToApplyAllowlist('update'))],
    ['has its apply queued at another nonce', queuedApply('update', { nonce: 43 })],
  ])('should add no notice, when the change it stops %s', (_, change) => {
    const { own, state } = cancelPanelOf(change, { cancel: mockAllowlistCancel(change, { nonce: 44 }) })

    expect(state).toBe(own)
  })

  it('should, when the change it stops is a queued apply at the same nonce, say that only one of the two can be executed', () => {
    const apply = queuedApply('update', { nonce: 43 })

    const { own, state } = cancelPanelOf(apply, { cancel: mockAllowlistCancel(apply, { nonce: 43 }) })

    expect(state).toEqual({
      ...own,
      notice: { lines: ['Only one of the apply and the cancel can be executed.'] },
    })
  })

  it('should keep the sign line of the cancel, when it shares the nonce of the apply', () => {
    const apply = queuedApply('remove', { nonce: 43 })

    const { state } = cancelPanelOf(apply, { cancel: mockAllowlistCancel(apply, { nonce: 43 }) })

    expect(state).toMatchObject({
      action: 'review',
      bannerLine2: 'Sign and execute the transaction to cancel the removal.',
    })
  })
})

describe('withRelatedTransactions on the panel of a cancel whose apply can run first', () => {
  const signedApply = (nonce = 43) => queuedApply('update', { nonce, confirmationsSubmitted: 2 })

  it('should, when the apply has every signature, no lower nonce before it and another nonce, say it can still be executed first', () => {
    const apply = signedApply(43)

    const { state } = cancelPanelOf(apply, {
      cancel: mockAllowlistCancel(apply, { nonce: 44 }),
      isApplyBehindLowerNonce: false,
    })

    expect(state).toMatchObject({
      notice: { lines: ['The apply can still be executed before this cancel has all its signatures.'] },
    })
  })

  it('should, when that apply shares the nonce of the cancel, say both that only one can be executed and that the apply can go first', () => {
    const apply = signedApply(43)

    const { state } = cancelPanelOf(apply, {
      cancel: mockAllowlistCancel(apply, { nonce: 43 }),
      isApplyBehindLowerNonce: false,
    })

    expect(state).toMatchObject({
      notice: {
        lines: [
          'Only one of the apply and the cancel can be executed.',
          'The apply can still be executed before this cancel has all its signatures.',
        ],
      },
    })
  })

  it.each([
    ['is behind a lower nonce', true],
    ['has a queue that is still being checked', 'loading'],
    ['has a queue that could not be checked', 'failed'],
    ['has a queue nobody checked', undefined],
  ] as const)('should not say the apply can go first, when the fully signed apply %s', (_, isApplyBehindLowerNonce) => {
    const apply = signedApply(43)

    const { own, state } = cancelPanelOf(apply, {
      cancel: mockAllowlistCancel(apply, { nonce: 44 }),
      isApplyBehindLowerNonce,
    })

    expect(state).toBe(own)
  })

  it('should not say the apply can go first, when the apply still waits for signatures', () => {
    const apply = queuedApply('update', { nonce: 43, confirmationsSubmitted: 1, confirmationsRequired: 2 })

    const { own, state } = cancelPanelOf(apply, {
      cancel: mockAllowlistCancel(apply, { nonce: 44 }),
      isApplyBehindLowerNonce: false,
    })

    expect(state).toBe(own)
  })

  it('should not say the apply can go first, when the cancel has every signature too', () => {
    const apply = signedApply(43)

    const { own, state } = cancelPanelOf(apply, {
      cancel: mockAllowlistCancel(apply, { nonce: 44, confirmationsSubmitted: 2 }),
      isApplyBehindLowerNonce: false,
    })

    expect(state).toBe(own)
  })

  it('should not say an apply can go first, when the change it stops is not queued yet', () => {
    const { own, state } = cancelPanelOf(withChangeRoot(mockReadyToApplyAllowlist('update')), {
      isApplyBehindLowerNonce: false,
    })

    expect(state).toBe(own)
  })
})

describe('withRelatedTransactions on the panel of a cancel whose change expired', () => {
  const EXPIRED_EDIT = withChangeRoot(mockExpiredRequestAllowlist('update'))

  it.each([
    [
      'an edit',
      EXPIRED_EDIT,
      'The edit expired and can no longer be applied. Signers can clean up this cancel: delete it, reject it on chain or replace it.',
    ],
    [
      'a removal',
      withChangeRoot(mockExpiredRequestAllowlist('remove')),
      'The removal expired and can no longer be applied. Signers can clean up this cancel: delete it, reject it on chain or replace it.',
    ],
  ])('should, when %s expired, say so and let a signer reject the cancel', (_, change, line) => {
    const { own, state } = cancelPanelOf(change)

    expect(state).toEqual({ ...own, notice: { lines: [line] }, reject: true })
  })

  it('should, when the window of the queued apply it stops closed, let a signer reject the cancel', () => {
    const apply = queuedApply('update', { expiresAt: mockExpiredPendingAllowlist().expiresAt })

    const { state } = cancelPanelOf(apply)

    expect(state).toMatchObject({
      notice: { lines: [expect.stringMatching(/^The edit expired and can no longer be applied\./)] },
      reject: true,
    })
  })

  it('should keep the review of the cancel beside the reject, so that it can still be executed', () => {
    const { state } = cancelPanelOf(EXPIRED_EDIT)

    expect(state).toMatchObject({
      action: 'review',
      bannerLine2: 'Sign and execute the transaction to cancel the edit.',
      reject: true,
    })
  })

  it('should let a proposer reject the cancel', () => {
    const { state } = cancelPanelOf(EXPIRED_EDIT, { viewer: MOCK_VIEWERS.proposer })

    expect(state).toMatchObject({ action: 'copy-link', reject: true })
  })

  it.each([
    ['no wallet is connected', MOCK_VIEWERS.disconnected],
    ['the wallet is neither a signer nor a proposer', MOCK_VIEWERS.nonSigner],
    ['it is not known yet whether the wallet is a proposer', UNKNOWN_PROPOSER],
  ])('should say the change expired but offer no reject, when %s', (_, viewer) => {
    const { own, state } = cancelPanelOf(EXPIRED_EDIT, { viewer })

    expect(state).toEqual({ ...own, notice: { lines: [expect.stringMatching(/^The edit expired/)] } })
  })

  it.each([
    ['executed', executed],
    ['failed', failed],
  ])('should, once the cancel %s, leave the panel as it is', (_, close) => {
    const { own, state } = cancelPanelOf(EXPIRED_EDIT, { cancel: close(mockAllowlistCancel(EXPIRED_EDIT)) })

    expect(own.kind).toBe('closed')
    expect(state).toBe(own)
  })
})

describe('withRelatedTransactions on the panel of a change with a queued cancel', () => {
  const changePanelOf = (policy: AllowlistDrawerPolicy, panel: Partial<Panel> = {}) =>
    panelOf({ policy, related: { cancel: mockAllowlistCancel(policy) }, ...panel })

  it('should, when no cancel is queued, leave the panel as it is', () => {
    const { own, state } = panelOf({ policy: withChangeRoot(mockAllowlistChangePending()), related: {} })

    expect(state).toBe(own)
  })

  it.each([
    ['an edit', withChangeRoot(mockAllowlistChangePending()), 'A cancel of this edit is queued.'],
    ['a removal', withChangeRoot(mockAllowlistRemovalScheduled()), 'A cancel of this removal is queued.'],
  ])(
    'should, while %s waits out the delay, link to its cancel in place of offering a second one',
    (_, policy, line) => {
      const { state } = changePanelOf(policy)

      expect(state).toEqual({
        kind: 'scheduled',
        operation: policy.scheduledChange?.operation,
        action: 'apply-later',
        disabled: true,
        cancel: undefined,
        notice: { lines: [line], linksToCancel: true },
      })
    },
  )

  it.each([
    [
      'a signer',
      MOCK_VIEWERS.signer,
      { action: 'apply', disabled: false },
      'Any signer or proposer can start this transaction.',
    ],
    [
      'a proposer',
      MOCK_VIEWERS.proposer,
      { action: 'apply', disabled: false },
      'Any signer or proposer can start this transaction.',
    ],
    [
      'a wallet that is neither a signer nor a proposer',
      MOCK_VIEWERS.nonSigner,
      { action: 'apply', disabled: true },
      'Only signers and proposers of this Safe account can apply this change.',
    ],
    ['a wallet not yet known to be a proposer', UNKNOWN_PROPOSER, { action: 'apply', disabled: true }, undefined],
    [
      'a viewer without a wallet',
      MOCK_VIEWERS.disconnected,
      { action: 'connect', disabled: false },
      'Connect a signer or proposer wallet to apply this change.',
    ],
  ] as const)(
    'should, for %s, keep the apply of a ready change, word its helper for the apply alone and offer no second cancel',
    (_, viewer, action, helper) => {
      const { state } = changePanelOf(withChangeRoot(mockReadyToApplyAllowlist('update')), { viewer })

      expect(state).toEqual({
        kind: 'ready-to-apply',
        operation: 'update',
        ...action,
        helper,
        cancel: undefined,
        notice: { lines: ['A cancel of this edit is queued.'], linksToCancel: true },
      })
    },
  )

  it('should, when the apply is queued at another nonce, keep its review and offer no second cancel', () => {
    const apply = queuedApply('update', { nonce: 43 })

    const { own, state } = panelOf({
      policy: apply,
      related: { cancel: mockAllowlistCancel(apply, { nonce: 44 }) },
    })

    expect(own).toHaveProperty('cancel.action', 'cancel')
    expect(state).toEqual({
      ...own,
      cancel: undefined,
      notice: { lines: ['A cancel of this edit is queued.'], linksToCancel: true },
    })
  })

  it('should, when the apply is queued at the nonce of the cancel, add that only one of the two can be executed', () => {
    const apply = queuedApply('remove', { nonce: 43 })

    const { state } = panelOf({ policy: apply, related: { cancel: mockAllowlistCancel(apply, { nonce: 43 }) } })

    expect(state).toMatchObject({
      action: 'review',
      notice: {
        lines: ['A cancel of this removal is queued.', 'Only one of the apply and the cancel can be executed.'],
        linksToCancel: true,
      },
    })
  })

  it('should, when the change expired, link to its cancel and disable the discard until the cancel is cleaned up', () => {
    const { state } = changePanelOf(withChangeRoot(mockExpiredRequestAllowlist('update')))

    expect(state).toEqual({
      kind: 'expired-request',
      operation: 'update',
      action: 'discard',
      disabled: true,
      helper: DISCARD_AFTER_CANCEL_HELPER,
      notice: { lines: ['A cancel of this edit is queued.'], linksToCancel: true },
    })
  })

  it.each([
    ['waits out the delay', withChangeRoot(mockAllowlistChangePending())],
    ['is ready to apply', withChangeRoot(mockReadyToApplyAllowlist('update'))],
    ['has its apply queued', queuedApply('update')],
  ])('should, when the cancel failed and the change %s, offer the cancel again', (_, policy) => {
    const { own, state } = panelOf({ policy, related: { cancel: failed(mockAllowlistCancel(policy)) } })

    expect(own).toHaveProperty('cancel.action', 'cancel')
    expect(state).toBe(own)
  })
})

describe('withRelatedTransactions on the panel of a change whose cancel is executed', () => {
  const afterCancelOf = (policy: AllowlistDrawerPolicy, viewer: Viewer = MOCK_VIEWERS.signer) =>
    panelOf({ policy, viewer, related: { cancel: executed(mockAllowlistCancel(policy)) } })

  it.each([
    ['a signer', MOCK_VIEWERS.signer],
    ['a viewer without a wallet', MOCK_VIEWERS.disconnected],
  ])('should, for %s, disable the apply of a ready edit and say the cancel is executed', (_, viewer) => {
    const { state } = afterCancelOf(withChangeRoot(mockReadyToApplyAllowlist('update')), viewer)

    expect(state).toEqual({
      kind: 'ready-to-apply',
      operation: 'update',
      action: 'apply',
      disabled: true,
      notice: {
        lines: [
          'The cancel of this edit is executed, so it can no longer be applied. It can take a moment to show here.',
        ],
        linksToCancel: true,
      },
    })
  })

  it('should disable the review of a queued apply, with no line that tells to sign it and no second cancel', () => {
    const { own, state } = afterCancelOf(queuedApply('remove'))

    expect(state).toEqual({
      ...own,
      disabled: true,
      cancel: undefined,
      bannerLine2: undefined,
      helper: undefined,
      notice: {
        lines: [
          'The cancel of this removal is executed, so it can no longer be applied. It can take a moment to show here.',
        ],
        linksToCancel: true,
      },
    })
  })

  it('should, while the change still reads as waiting out the delay, offer no cancel and say the cancel is executed', () => {
    const { state } = afterCancelOf(withChangeRoot(mockAllowlistChangePending()))

    expect(state).toMatchObject({
      kind: 'scheduled',
      action: 'apply-later',
      disabled: true,
      cancel: undefined,
      notice: { lines: [expect.stringMatching(/^The cancel of this edit is executed/)], linksToCancel: true },
    })
  })

  it('should say the cancel is executed on an expired change', () => {
    const { state } = afterCancelOf(withChangeRoot(mockExpiredRequestAllowlist('update')))

    expect(state).toEqual({
      kind: 'expired-request',
      operation: 'update',
      action: 'none',
      notice: { lines: [expect.stringMatching(/^The cancel of this edit is executed/)], linksToCancel: true },
    })
  })
})

describe('withRelatedTransactions on an expired change whose apply is still queued', () => {
  const EXPIRED = mockExpiredRequestAllowlist('update')
  const expiredPanelOf = (viewer: Viewer, related: RelatedTransactions = { hasQueuedApply: true }) =>
    panelOf({ policy: EXPIRED, viewer, related })

  it.each([
    ['a signer', MOCK_VIEWERS.signer],
    ['a proposer', MOCK_VIEWERS.proposer],
  ])('should ask %s to reject the apply to clean up the queue', (_, viewer) => {
    expect(expiredPanelOf(viewer).state).toEqual({
      kind: 'expired-request',
      operation: 'update',
      action: 'reject',
      disabled: false,
      helper:
        'The apply transaction is still in the queue and can no longer be executed. Reject it to clean up the queue.',
    })
  })

  it('should ask a viewer without a wallet to connect one to reject it', () => {
    expect(expiredPanelOf(MOCK_VIEWERS.disconnected).state).toEqual({
      kind: 'expired-request',
      operation: 'update',
      action: 'connect',
      helper: 'The apply transaction is still in the queue. Connect a signer or proposer wallet to reject it.',
    })
  })

  it('should disable the reject and say who can, when the wallet is neither a signer nor a proposer', () => {
    expect(expiredPanelOf(MOCK_VIEWERS.nonSigner).state).toEqual({
      kind: 'expired-request',
      operation: 'update',
      action: 'reject',
      disabled: true,
      helper:
        'The apply transaction is still in the queue. Only signers and proposers of this Safe account can reject it.',
    })
  })

  it('should disable the reject without a reason, while it is not known whether the wallet is a proposer', () => {
    expect(expiredPanelOf(UNKNOWN_PROPOSER).state).toMatchObject({
      action: 'reject',
      disabled: true,
      helper: undefined,
    })
  })

  it('should leave the discard, when no apply is left in the queue', () => {
    const { own, state } = expiredPanelOf(MOCK_VIEWERS.signer, { hasQueuedApply: false })

    expect(own).toMatchObject({ kind: 'expired-request', operation: 'update', action: 'discard' })
    expect(state).toBe(own)
  })

  it.each([
    ['is still read', 'loading', "Checking the Safe's queue…"],
    ['could not be read', 'failed', "Couldn't check the Safe's queue. Reload to try again."],
  ] as const)('should disable the discard and say why, while the queue %s', (_, hasQueuedApply, helper) => {
    const { state } = expiredPanelOf(MOCK_VIEWERS.signer, { hasQueuedApply })

    expect(state).toEqual({
      kind: 'expired-request',
      operation: 'update',
      action: 'discard',
      disabled: true,
      helper,
    })
  })

  it('should keep the discard of an expired first setup, whose apply is never looked for', () => {
    const policy = mockExpiredRequestAllowlist('create')

    const { own, state } = panelOf({ policy, related: { hasQueuedApply: false } })

    expect(own).toMatchObject({ kind: 'expired-request', operation: 'create', action: 'discard' })
    expect(state).toBe(own)
  })

  it('should offer the reject and link to the cancel, when a cancel is queued as well', () => {
    const policy = withChangeRoot(EXPIRED)

    const { state } = panelOf({ policy, related: { hasQueuedApply: true, cancel: mockAllowlistCancel(policy) } })

    expect(state).toMatchObject({
      action: 'reject',
      disabled: false,
      notice: { lines: ['A cancel of this edit is queued.'], linksToCancel: true },
    })
  })
})

describe('withRelatedTransactions on a panel that shows no change', () => {
  it.each([
    ['the rules in force', mockActiveAllowlist()],
    ['an applied removal that waits for the guard to come off', mockAllowlistAwaitingGuardRemoval()],
    ['an allowlist that is not enforced', mockUnenforcedAllowlist()],
    ['an executed transaction', mockProcessingAllowlist({ operation: 'update', step: 'apply' })],
  ])('should leave the panel of %s as it is, whatever is queued beside it', (_, policy) => {
    const related = { cancel: mockAllowlistCancel(policy), hasQueuedApply: true }

    const { own, state } = panelOf({ policy, related })

    expect(state).toBe(own)
  })

  it('should not ask to reject an apply, when the change it belongs to has not expired', () => {
    const { own, state } = panelOf({
      policy: mockReadyToApplyAllowlist('update'),
      related: { hasQueuedApply: true },
    })

    expect(state).toBe(own)
  })
})
