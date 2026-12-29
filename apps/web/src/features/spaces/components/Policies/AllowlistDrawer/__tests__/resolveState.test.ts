import { MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  mockActivatingAllowlist,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockAllowlistRemovalScheduled,
  mockExpiredPendingAllowlist,
  mockExpiredRequestAllowlist,
  mockReadyToApplyAllowlist,
  mockFailedAllowlist,
  mockFullySignedPendingAllowlist,
  mockPartlyEnabledAllowlist,
  mockPendingAllowlist,
  mockProcessingAllowlist,
  mockUnenforcedAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import { EXPIRED_REQUEST_HELPER } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import type { AllowlistCancelRow } from '../../utils/allowlistCancel'
import { resolveAllowlistDrawerState, withGuardRemovalCheck, type LowerNonceCheck } from '../resolveState'

describe('resolveAllowlistDrawerState', () => {
  it('should let a signer manage an active allowlist', () => {
    expect(resolveAllowlistDrawerState(mockActiveAllowlist(), MOCK_VIEWERS.signer, 'Treasury')).toEqual({
      kind: 'active',
      action: 'manage',
      disabled: false,
    })
  })

  it('should ask a viewer without a wallet to connect one', () => {
    expect(resolveAllowlistDrawerState(mockActiveAllowlist(), MOCK_VIEWERS.disconnected, 'Treasury')).toMatchObject({
      action: 'connect',
      helper: 'Connect a signer or proposer wallet to edit.',
    })
  })

  it('should disable editing, when the wallet is neither a signer nor a proposer', () => {
    expect(resolveAllowlistDrawerState(mockActiveAllowlist(), MOCK_VIEWERS.nonSigner, 'Treasury')).toMatchObject({
      action: 'manage',
      disabled: true,
      helper: 'Only signers and proposers of this Safe account can edit this allowlist.',
    })
  })

  it('should, when the wallet is a proposer, let it manage an active allowlist', () => {
    expect(resolveAllowlistDrawerState(mockActiveAllowlist(), MOCK_VIEWERS.proposer, 'Treasury')).toEqual({
      kind: 'active',
      action: 'manage',
      disabled: false,
    })
  })

  it('should, when it is not known yet whether the wallet is a proposer, disable editing without a reason', () => {
    const viewer = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

    expect(resolveAllowlistDrawerState(mockActiveAllowlist(), viewer, 'Treasury')).toEqual({
      kind: 'active',
      action: 'manage',
      disabled: true,
      helper: undefined,
    })
  })

  it('should let a signer remove the guard, when an applied removal waits for it', () => {
    expect(resolveAllowlistDrawerState(mockAllowlistAwaitingGuardRemoval(), MOCK_VIEWERS.signer, 'Treasury')).toEqual({
      kind: 'remove-guard',
      action: 'remove-guard',
      disabled: false,
      helper: 'Any signer or proposer can start this transaction.',
      bannerTitle: 'Your allowlist is removed',
      bannerLine2: "Remove the guard to finish. Until then, this Safe account can't send anything.",
    })
  })

  it('should, when the guard that waits to come off is only in the module slot, say that modules are blocked until then', () => {
    const awaiting = mockAllowlistAwaitingGuardRemoval({ missingGuardSlot: 'transaction' })

    expect(resolveAllowlistDrawerState(awaiting, MOCK_VIEWERS.signer, 'Treasury')).toMatchObject({
      kind: 'remove-guard',
      action: 'remove-guard',
      disabled: false,
      bannerLine2: "Remove the guard to finish. Until then, modules can't send anything from this Safe account.",
    })
  })

  it('should, when the queued guard removal takes off a guard that is only in the module slot, say that modules are blocked until then', () => {
    const guardRemoval = mockPendingAllowlist({
      operation: 'remove',
      step: 'remove-guard',
      missingGuardSlot: 'transaction',
    })

    expect(resolveAllowlistDrawerState(guardRemoval, MOCK_VIEWERS.signer, 'Payroll')).toMatchObject({
      kind: 'pending',
      bannerTitle: "Modules can't send anything from this Safe account until the guard is removed.",
    })
  })

  it('should ask to connect a signer or proposer wallet, when the guard waits to be removed and no wallet is connected', () => {
    expect(
      resolveAllowlistDrawerState(mockAllowlistAwaitingGuardRemoval(), MOCK_VIEWERS.disconnected, 'Treasury'),
    ).toMatchObject({
      kind: 'remove-guard',
      action: 'connect',
      helper: 'Connect a signer or proposer wallet to remove the guard.',
    })
  })

  it('should disable removing the guard, when the wallet is neither a signer nor a proposer', () => {
    expect(
      resolveAllowlistDrawerState(mockAllowlistAwaitingGuardRemoval(), MOCK_VIEWERS.nonSigner, 'Treasury'),
    ).toMatchObject({
      kind: 'remove-guard',
      action: 'remove-guard',
      disabled: true,
      helper: 'Only signers and proposers of this Safe account can remove the guard.',
    })
  })

  it('should, when the wallet is a proposer, let it remove the guard', () => {
    expect(resolveAllowlistDrawerState(mockAllowlistAwaitingGuardRemoval(), MOCK_VIEWERS.proposer, 'Treasury')).toEqual(
      {
        kind: 'remove-guard',
        action: 'remove-guard',
        disabled: false,
        helper: 'Any signer or proposer can start this transaction.',
        bannerTitle: 'Your allowlist is removed',
        bannerLine2: "Remove the guard to finish. Until then, this Safe account can't send anything.",
      },
    )
  })

  it('should, when it is not known yet whether the wallet is a proposer, disable removing the guard without a reason', () => {
    const viewer = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

    expect(resolveAllowlistDrawerState(mockAllowlistAwaitingGuardRemoval(), viewer, 'Treasury')).toEqual({
      kind: 'remove-guard',
      action: 'remove-guard',
      disabled: true,
      helper: undefined,
      bannerTitle: 'Your allowlist is removed',
      bannerLine2: "Remove the guard to finish. Until then, this Safe account can't send anything.",
    })
  })

  it.each([
    ['a signer', MOCK_VIEWERS.signer],
    ['a viewer without a wallet', MOCK_VIEWERS.disconnected],
  ])('should, for %s, report an unenforced allowlist with no action', (_, viewer) => {
    expect(resolveAllowlistDrawerState(mockUnenforcedAllowlist(), viewer, 'Treasury')).toEqual({
      kind: 'unenforced',
      action: 'none',
      bannerTitle: 'Safe policy guard removed',
      bannerLine2: 'Allowlist not applied as the guard is removed.',
    })
  })

  it.each([
    ['a signer', MOCK_VIEWERS.signer],
    ['a proposer', MOCK_VIEWERS.proposer],
  ])(
    'should, when only the module guard slot is empty, say the allowlist is not fully applied and let %s remove it',
    (_, viewer) => {
      expect(resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('module'), viewer, 'Treasury')).toEqual({
        kind: 'unenforced',
        action: 'remove',
        disabled: false,
        helper: 'To fix this, remove the allowlist and set it up again.',
        bannerTitle: 'Safe policy guard only partly enabled',
        bannerLine2:
          "Allowlist not fully applied: the Safe policy guard isn't set as the module guard, so transactions sent through modules skip it. To fix this, remove the allowlist and set it up again.",
      })
    },
  )

  it('should, when only the module guard slot is empty and no wallet is connected, ask to connect one to remove the allowlist', () => {
    expect(
      resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('module'), MOCK_VIEWERS.disconnected, 'Treasury'),
    ).toMatchObject({
      kind: 'unenforced',
      action: 'connect',
      disabled: false,
      helper: 'Connect a signer or proposer wallet to remove this allowlist.',
    })
  })

  it('should, when only the module guard slot is empty and the wallet is neither a signer nor a proposer, disable Remove and say why', () => {
    expect(
      resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('module'), MOCK_VIEWERS.nonSigner, 'Treasury'),
    ).toMatchObject({
      action: 'remove',
      disabled: true,
      helper: 'Only signers and proposers of this Safe account can remove this allowlist.',
    })
  })

  it('should, when only the module guard slot is empty and it is not known yet whether the wallet is a proposer, disable Remove without a reason', () => {
    const viewer = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

    expect(resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('module'), viewer, 'Treasury')).toMatchObject({
      action: 'remove',
      disabled: true,
      helper: undefined,
    })
  })

  it('should, when only the module guard slot is empty and the row of a change stands beside it, hold the removal until that change is done', () => {
    const state = resolveAllowlistDrawerState(
      mockPartlyEnabledAllowlist('module'),
      MOCK_VIEWERS.signer,
      'Treasury',
      undefined,
      Date.now(),
      '1 minute',
      undefined,
      { reason: 'requested' },
    )

    expect(state).toMatchObject({
      action: 'remove',
      disabled: true,
      helper: "A change to this allowlist is in progress. Wait until it's done to make another.",
    })
  })

  it.each([
    ['a signer', MOCK_VIEWERS.signer],
    ['a proposer', MOCK_VIEWERS.proposer],
  ])(
    'should, when only the transaction guard slot is empty, say the allowlist is not fully applied and let %s remove it',
    (_, viewer) => {
      expect(resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('transaction'), viewer, 'Treasury')).toEqual({
        kind: 'unenforced',
        action: 'remove',
        disabled: false,
        helper: 'To fix this, remove the allowlist and set it up again.',
        bannerTitle: 'Safe policy guard only partly enabled',
        bannerLine2:
          "Allowlist not fully applied: the Safe policy guard isn't set as the transaction guard, so the owners can still send any token to any address. To fix this, remove the allowlist and set it up again.",
      })
    },
  )

  it('should, when only the transaction guard slot is empty and no wallet is connected, ask to connect one to remove the allowlist', () => {
    expect(
      resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('transaction'), MOCK_VIEWERS.disconnected, 'Treasury'),
    ).toMatchObject({
      kind: 'unenforced',
      action: 'connect',
      disabled: false,
      helper: 'Connect a signer or proposer wallet to remove this allowlist.',
    })
  })

  it('should, when only the transaction guard slot is empty and the wallet is neither a signer nor a proposer, disable Remove and say why', () => {
    expect(
      resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('transaction'), MOCK_VIEWERS.nonSigner, 'Treasury'),
    ).toMatchObject({
      action: 'remove',
      disabled: true,
      helper: 'Only signers and proposers of this Safe account can remove this allowlist.',
    })
  })

  it('should, when only the transaction guard slot is empty and the row of a change stands beside it, hold the removal until that change is done', () => {
    const state = resolveAllowlistDrawerState(
      mockPartlyEnabledAllowlist('transaction'),
      MOCK_VIEWERS.signer,
      'Treasury',
      undefined,
      Date.now(),
      '1 minute',
      undefined,
      { reason: 'requested' },
    )

    expect(state).toMatchObject({
      action: 'remove',
      disabled: true,
      helper: "A change to this allowlist is in progress. Wait until it's done to make another.",
    })
  })

  it.each([
    ['disable the removal for a signer', MOCK_VIEWERS.signer, { action: 'remove', disabled: true, isBlocked: true }],
    [
      'still ask for a wallet when none is connected',
      MOCK_VIEWERS.disconnected,
      { action: 'connect', disabled: false },
    ],
  ])('should, while the queue of a partly enabled allowlist loads, %s', (_, viewer, expected) => {
    const state = resolveAllowlistDrawerState(
      mockPartlyEnabledAllowlist('module'),
      viewer,
      'Treasury',
      undefined,
      Date.now(),
      '1 minute',
      undefined,
      { reason: 'loading' },
    )

    expect(state).toMatchObject(expected)
  })

  it('should show a change waiting out the delay even when the allowlist is not enforced', () => {
    const policy = { ...mockAllowlistChangePending(), enabled: false }

    expect(resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury').kind).toBe('scheduled')
  })

  it('should send a signer who has not signed to review the transaction', () => {
    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.signer, 'Payroll')).toEqual({
      kind: 'pending',
      operation: 'create',
      action: 'review',
      bannerTitle: 'The allowlist is not active as the transaction is not yet executed.',
      bannerLine2: 'Sign and execute the transaction to activate.',
      signed: 1,
      required: 2,
    })
  })

  it('should send a signer to review the transaction while it is not known whether they have signed', () => {
    const signer = { ...MOCK_VIEWERS.signer, hasSigned: undefined }

    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), signer, 'Payroll')).toMatchObject({
      kind: 'pending',
      action: 'review',
    })
  })

  it('should offer the transaction link to a signer who has already signed', () => {
    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.signerWhoSigned, 'Payroll')).toMatchObject({
      action: 'copy-link',
      bannerLine2: expect.stringMatching(/^You've signed\./),
    })
  })

  it('should offer the transaction link to a wallet that is not a signer', () => {
    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.nonSigner, 'Payroll')).toMatchObject({
      action: 'copy-link',
    })
  })

  it('should, when the wallet is a proposer, offer the link of a transaction that still waits for signatures', () => {
    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.proposer, 'Payroll')).toEqual({
      kind: 'pending',
      operation: 'create',
      action: 'copy-link',
      bannerTitle: 'The allowlist is not active as the transaction is not yet executed.',
      signed: 1,
      required: 2,
    })
  })

  it('should name the Safe when asking a viewer without a wallet to connect a signer', () => {
    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.disconnected, 'Payroll')).toMatchObject({
      action: 'connect',
      helper: 'Connect a signer wallet of Payroll to sign.',
    })
  })

  it.each([
    ['a signer', MOCK_VIEWERS.signer],
    ['nobody', MOCK_VIEWERS.disconnected],
  ])(
    'should, when %s looks at rules that have the row of a change beside them, hold the edit until that change is done',
    (_, viewer) => {
      const state = resolveAllowlistDrawerState(
        mockActiveAllowlist(),
        viewer,
        'Treasury',
        undefined,
        Date.now(),
        '1 minute',
        undefined,
        { reason: 'requested' },
      )

      expect(state).toEqual({
        kind: 'active',
        action: 'manage',
        disabled: true,
        isBlocked: true,
        helper: "A change to this allowlist is in progress. Wait until it's done to make another.",
      })
    },
  )

  it('should, when a queued transaction changes the guard of the Safe, disable the edit and ask to reject or delete it', () => {
    const state = resolveAllowlistDrawerState(
      mockActiveAllowlist(),
      MOCK_VIEWERS.signer,
      'Treasury',
      undefined,
      Date.now(),
      '1 minute',
      undefined,
      { reason: 'guard-queued', safeTxHash: `0x${'ab'.repeat(32)}` },
    )

    expect(state).toEqual({
      kind: 'active',
      action: 'manage',
      disabled: true,
      isBlocked: true,
      helper: "A queued transaction changes this Safe's guard. Reject or delete it first.",
    })
  })

  it.each([
    ['disable the edit for a signer', MOCK_VIEWERS.signer, { disabled: true, isBlocked: true, action: 'manage' }],
    [
      'still ask for a wallet when none is connected',
      MOCK_VIEWERS.disconnected,
      { disabled: false, action: 'connect' },
    ],
  ])('should, while the queue of the Safe is not read yet, %s', (_, viewer, expected) => {
    const state = resolveAllowlistDrawerState(
      mockActiveAllowlist(),
      viewer,
      'Treasury',
      undefined,
      Date.now(),
      '1 minute',
      undefined,
      { reason: 'loading' },
    )

    expect(state).toMatchObject(expected)
  })

  it('should let anyone execute a fully signed transaction', () => {
    expect(
      resolveAllowlistDrawerState(
        mockFullySignedPendingAllowlist(),
        MOCK_VIEWERS.nonSigner,
        'Payroll',
        undefined,
        Date.now(),
        '1 minute',
        false,
      ),
    ).toMatchObject({ action: 'review', bannerLine2: 'Execute the transaction to activate.' })
  })

  it.each(['loading', 'failed'] as const)(
    'should, when the nonce of the Safe is %s, hold the review of a fully signed transaction without telling to execute it',
    (nonceCheck) => {
      const state = resolveAllowlistDrawerState(
        mockFullySignedPendingAllowlist(),
        MOCK_VIEWERS.signer,
        'Payroll',
        undefined,
        Date.now(),
        '1 minute',
        nonceCheck,
      )

      expect(state).toEqual({
        kind: 'pending',
        operation: 'create',
        action: 'review',
        bannerTitle: 'The allowlist is not active as the transaction is not yet executed.',
        signed: 2,
        required: 2,
        nonceUnknown: nonceCheck,
      })
    },
  )

  it('should, when nobody says whether a fully signed transaction waits for a lower nonce, read the nonce as loading', () => {
    expect(
      resolveAllowlistDrawerState(mockFullySignedPendingAllowlist(), MOCK_VIEWERS.signer, 'Payroll'),
    ).toMatchObject({ action: 'review', nonceUnknown: 'loading' })
  })

  it('should, when a fully signed transaction waits for a lower nonce, tell to execute those first and hold the review', () => {
    const state = resolveAllowlistDrawerState(
      mockFullySignedPendingAllowlist(),
      MOCK_VIEWERS.signer,
      'Payroll',
      undefined,
      Date.now(),
      '1 minute',
      true,
    )

    expect(state).toMatchObject({
      kind: 'pending',
      action: 'review',
      waitsForLowerNonce: true,
      bannerLine2: 'First execute the transactions with a lower nonce in the queue of Payroll.',
      helper: 'Transactions with a lower nonce must be executed first.',
    })
  })

  it('should, when a fully signed transaction is next in the queue, let the viewer execute it', () => {
    const state = resolveAllowlistDrawerState(
      mockFullySignedPendingAllowlist(),
      MOCK_VIEWERS.signer,
      'Payroll',
      undefined,
      Date.now(),
      '1 minute',
      false,
    )

    expect(state).toEqual({
      kind: 'pending',
      operation: 'create',
      action: 'review',
      bannerTitle: 'The allowlist is not active as the transaction is not yet executed.',
      bannerLine2: 'Execute the transaction to activate.',
      signed: 2,
      required: 2,
    })
  })

  it('should, when a fully signed transaction waits for a lower nonce and no wallet is connected, tell to execute those first', () => {
    const state = resolveAllowlistDrawerState(
      mockFullySignedPendingAllowlist(),
      MOCK_VIEWERS.disconnected,
      'Payroll',
      undefined,
      Date.now(),
      '1 minute',
      true,
    )

    expect(state).toMatchObject({
      action: 'connect',
      waitsForLowerNonce: true,
      bannerLine2: 'First execute the transactions with a lower nonce in the queue of Payroll.',
    })
  })

  it('should, when a transaction still waits for signatures, not wait for a lower nonce yet', () => {
    const state = resolveAllowlistDrawerState(
      mockPendingAllowlist(),
      MOCK_VIEWERS.signer,
      'Payroll',
      undefined,
      Date.now(),
      '1 minute',
      true,
    )

    expect(state).toMatchObject({ action: 'review', bannerLine2: 'Sign and execute the transaction to activate.' })
    expect(state).not.toHaveProperty('waitsForLowerNonce')
  })

  it('should say the allowlist is active, when an executed first setup applied its rules at once', () => {
    expect(
      resolveAllowlistDrawerState(
        { ...mockPendingAllowlist(), appliesOnExecution: true },
        MOCK_VIEWERS.signer,
        'Payroll',
        'executed',
      ),
    ).toMatchObject({
      kind: 'closed',
      bannerLine2: 'The allowlist is active now. It can take a moment to show here.',
    })
  })

  it('should say the new rules apply, when the executed transaction applied an edit', () => {
    const apply = mockPendingAllowlist({ operation: 'update', step: 'apply' })

    const state = resolveAllowlistDrawerState(apply, MOCK_VIEWERS.signer, 'Payroll', 'executed')

    expect(state).toMatchObject({
      kind: 'closed',
      bannerLine2: 'The new rules apply now. It can take a moment to show here.',
    })
  })

  it('should say the rules are removed and the guard is next, when the executed transaction applied a removal', () => {
    const apply = mockPendingAllowlist({ operation: 'remove', step: 'apply' })

    const state = resolveAllowlistDrawerState(apply, MOCK_VIEWERS.signer, 'Payroll', 'executed')

    expect(state).toMatchObject({
      kind: 'closed',
      bannerLine2: 'The rules are removed. Remove the guard to finish. It can take a moment to show here.',
    })
  })

  it('should say the guard is removed, when the executed transaction took the guard off', () => {
    const guardRemoval = mockPendingAllowlist({ operation: 'remove', step: 'remove-guard' })

    const state = resolveAllowlistDrawerState(guardRemoval, MOCK_VIEWERS.signer, 'Payroll', 'executed')

    expect(state).toMatchObject({
      kind: 'closed',
      bannerLine2: 'The guard is removed. It can take a moment to show here.',
    })
  })

  it('should say the given delay, when an executed transaction waits out the installed guard', () => {
    expect(
      resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.signer, 'Payroll', 'executed', 0, '10 minutes'),
    ).toMatchObject({
      bannerLine2: 'After 10 minutes, a second transaction needs to be executed to activate the allowlist.',
    })
  })

  it.each([
    [
      'executed',
      'The transaction was executed.',
      'After 1 minute, a second transaction needs to be executed to activate the allowlist.',
    ],
    [
      'failed',
      'The transaction failed and can no longer be executed.',
      'Close this panel to see the current policies.',
    ],
    ['deleted', 'The transaction was deleted.', 'Close this panel to see the current policies.'],
    [
      'replaced',
      'Another transaction used this nonce, so this one can no longer be executed.',
      'Close this panel to see the current policies.',
    ],
    ['expired', 'Transaction expired', 'It can no longer be signed. Set up the allowlist again to retry.'],
  ] as const)('should, once the transaction was %s, report it with no action', (outcome, bannerTitle, bannerLine2) => {
    expect(resolveAllowlistDrawerState(mockPendingAllowlist(), MOCK_VIEWERS.signer, 'Payroll', outcome)).toEqual({
      kind: 'closed',
      operation: 'create',
      action: 'none',
      bannerTitle,
      bannerLine2,
    })
  })

  it('should offer a disabled apply and a cancel while an edit waits out the delay', () => {
    expect(resolveAllowlistDrawerState(mockAllowlistChangePending(), MOCK_VIEWERS.signer, 'Treasury')).toEqual({
      kind: 'scheduled',
      operation: 'update',
      action: 'apply-later',
      disabled: true,
      cancel: { change: 'edit', action: 'cancel', disabled: false },
    })
  })

  it('should offer only a disabled apply while a new allowlist waits out the delay', () => {
    expect(resolveAllowlistDrawerState(mockActivatingAllowlist(), MOCK_VIEWERS.signer, 'Treasury')).toEqual({
      kind: 'scheduled',
      operation: 'create',
      action: 'apply-later',
      disabled: true,
    })
  })

  it.each([
    ['viewer without a wallet', MOCK_VIEWERS.disconnected],
    ['wallet that is not a signer', MOCK_VIEWERS.nonSigner],
  ])('should keep apply disabled for a %s while the delay runs', (_, viewer) => {
    expect(resolveAllowlistDrawerState(mockAllowlistChangePending(), viewer, 'Treasury')).toMatchObject({
      action: 'apply-later',
      disabled: true,
    })
  })

  it.each([
    [
      'signer',
      MOCK_VIEWERS.signer,
      {
        action: 'apply',
        disabled: false,
        helper: 'Any signer or proposer can apply or cancel this change.',
        cancel: { change: 'edit', action: 'cancel', disabled: false },
      },
    ],
    [
      'viewer without a wallet',
      MOCK_VIEWERS.disconnected,
      {
        action: 'connect',
        disabled: false,
        helper: 'Connect a signer or proposer wallet to apply or cancel the edit.',
      },
    ],
    [
      'wallet that is neither a signer nor a proposer',
      MOCK_VIEWERS.nonSigner,
      {
        action: 'apply',
        disabled: true,
        helper: 'Only signers and proposers of this Safe account can apply or cancel this change.',
        cancel: { change: 'edit', action: 'cancel', disabled: true },
      },
    ],
  ] as const)('should, for a %s, resolve an edit whose delay is over', (_, viewer, expected) => {
    expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist('update'), viewer, 'Treasury')).toEqual({
      kind: 'ready-to-apply',
      operation: 'update',
      ...expected,
    })
  })

  it.each([
    [
      'signer',
      MOCK_VIEWERS.signer,
      { action: 'apply', disabled: false, helper: 'Any signer or proposer can start this transaction.' },
    ],
    [
      'viewer without a wallet',
      MOCK_VIEWERS.disconnected,
      { action: 'connect', disabled: false, helper: 'Connect a signer or proposer wallet to apply the allowlist.' },
    ],
    [
      'wallet that is neither a signer nor a proposer',
      MOCK_VIEWERS.nonSigner,
      {
        action: 'apply',
        disabled: true,
        helper: 'Only signers and proposers of this Safe account can apply this allowlist.',
      },
    ],
  ] as const)(
    'should, for a %s, resolve a new allowlist whose delay is over without a cancel',
    (_, viewer, expected) => {
      expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist(), viewer, 'Treasury')).toEqual({
        kind: 'ready-to-apply',
        operation: 'create',
        ...expected,
      })
    },
  )

  it('should, when no wallet is connected, ask for one to apply or cancel a removal whose delay is over', () => {
    const policy = mockAllowlistRemovalScheduled()
    const afterDelay = ((policy.scheduledChange?.appliesAt ?? 0) + 60) * 1_000

    expect(resolveAllowlistDrawerState(policy, MOCK_VIEWERS.disconnected, 'Treasury', undefined, afterDelay)).toEqual({
      kind: 'ready-to-apply',
      operation: 'remove',
      action: 'connect',
      disabled: false,
      helper: 'Connect a signer or proposer wallet to apply or cancel the removal.',
    })
  })

  it('should, when the wallet is a proposer, let it apply a request whose delay is over', () => {
    expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist('update'), MOCK_VIEWERS.proposer, 'Treasury')).toEqual(
      {
        kind: 'ready-to-apply',
        operation: 'update',
        action: 'apply',
        disabled: false,
        helper: 'Any signer or proposer can apply or cancel this change.',
        cancel: { change: 'edit', action: 'cancel', disabled: false },
      },
    )
  })

  it('should, when it is not known yet whether the wallet is a proposer, disable applying without a reason', () => {
    const viewer = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

    expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist('update'), viewer, 'Treasury')).toEqual({
      kind: 'ready-to-apply',
      operation: 'update',
      action: 'apply',
      disabled: true,
      helper: undefined,
      cancel: { change: 'edit', action: 'cancel', disabled: true, helper: undefined },
    })
  })

  it('should let a signer apply a change to a live allowlist once its delay is over', () => {
    expect(
      resolveAllowlistDrawerState(mockReadyToApplyAllowlist('update'), MOCK_VIEWERS.signer, 'Treasury'),
    ).toMatchObject({
      kind: 'ready-to-apply',
      operation: 'update',
      action: 'apply',
    })
  })

  it.each(['create', 'update', 'remove'] as const)(
    'should offer to discard a %s request whose apply window closed, and say how to go on',
    (operation) => {
      expect(
        resolveAllowlistDrawerState(mockExpiredRequestAllowlist(operation), MOCK_VIEWERS.signer, 'Treasury'),
      ).toEqual({ kind: 'expired-request', operation, action: 'discard', helper: EXPIRED_REQUEST_HELPER[operation] })
    },
  )

  it('should resolve the waiting state against the time passed in', () => {
    const policy = mockActivatingAllowlist()
    const afterDelay = (policy.scheduledChange!.appliesAt + 60) * 1_000

    expect(resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury', undefined, afterDelay)).toMatchObject({
      kind: 'ready-to-apply',
    })
  })

  it('should report a failed policy as failed without an outcome passed in', () => {
    expect(resolveAllowlistDrawerState(mockFailedAllowlist(), MOCK_VIEWERS.signer, 'Payroll')).toMatchObject({
      kind: 'closed',
      action: 'none',
      bannerTitle: 'The transaction failed and can no longer be executed.',
    })
  })

  it('should, when the row is processing, report its transaction as executed without an outcome passed in', () => {
    expect(resolveAllowlistDrawerState(mockProcessingAllowlist(), MOCK_VIEWERS.signer, 'Payroll')).toMatchObject({
      kind: 'closed',
      action: 'none',
      bannerTitle: 'The transaction was executed.',
    })
  })

  it('should close an expired pending transaction without an outcome passed in', () => {
    expect(resolveAllowlistDrawerState(mockExpiredPendingAllowlist(), MOCK_VIEWERS.signer, 'Payroll')).toMatchObject({
      kind: 'closed',
      action: 'none',
      bannerTitle: 'Transaction expired',
    })
  })
  describe('the cancel of a requested change', () => {
    const queuedApply = (operation: 'update' | 'remove') =>
      mockPendingAllowlist({ operation, step: 'apply', expiresAt: undefined })

    it('should name the removal, when a removal waits out the delay', () => {
      const state = resolveAllowlistDrawerState(mockAllowlistRemovalScheduled(), MOCK_VIEWERS.signer, 'Treasury')

      expect(state).toMatchObject({ cancel: { change: 'removal', action: 'cancel', disabled: false } })
    })

    it('should, when no wallet is connected while the delay runs, offer to connect one in place of the cancel', () => {
      const state = resolveAllowlistDrawerState(mockAllowlistChangePending(), MOCK_VIEWERS.disconnected, 'Treasury')

      expect(state).toMatchObject({
        action: 'apply-later',
        cancel: {
          change: 'edit',
          action: 'connect',
          disabled: false,
          helper: 'Connect a signer or proposer wallet to cancel the edit.',
        },
      })
    })

    it('should let a proposer cancel a change that waits out the delay', () => {
      const state = resolveAllowlistDrawerState(mockAllowlistChangePending(), MOCK_VIEWERS.proposer, 'Treasury')

      expect(state).toMatchObject({ cancel: { action: 'cancel', disabled: false } })
    })

    it('should disable the cancel with the reason, when the wallet is neither a signer nor a proposer', () => {
      const state = resolveAllowlistDrawerState(mockAllowlistRemovalScheduled(), MOCK_VIEWERS.nonSigner, 'Treasury')

      expect(state).toMatchObject({
        cancel: {
          action: 'cancel',
          disabled: true,
          helper: 'Only signers and proposers of this Safe account can cancel the removal.',
        },
      })
    })

    it('should disable the cancel without a reason, while it is not known whether the wallet is a proposer', () => {
      const viewer = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

      const state = resolveAllowlistDrawerState(mockAllowlistChangePending(), viewer, 'Treasury')

      expect(state).toMatchObject({ cancel: { action: 'cancel', disabled: true, helper: undefined } })
    })

    it('should offer no cancel, when the apply window is over and no wallet is connected', () => {
      const state = resolveAllowlistDrawerState(
        mockReadyToApplyAllowlist('update'),
        MOCK_VIEWERS.disconnected,
        'Treasury',
      )

      expect(state).not.toHaveProperty('cancel')
    })

    it.each([
      ['waits out the delay', mockActivatingAllowlist()],
      ['can be applied', mockReadyToApplyAllowlist()],
      ['has its apply queued', mockPendingAllowlist({ operation: 'create', step: 'apply', expiresAt: undefined })],
    ])('should offer no cancel of a new allowlist that %s', (_, policy) => {
      const state = resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury')

      expect(state).not.toHaveProperty('cancel')
    })

    it('should offer no cancel, when the requested change expired', () => {
      const state = resolveAllowlistDrawerState(mockExpiredRequestAllowlist('update'), MOCK_VIEWERS.signer, 'Treasury')

      expect(state).not.toHaveProperty('cancel')
    })

    it.each([
      ['an edit', 'update', 'edit'],
      ['a removal', 'remove', 'removal'],
    ] as const)('should let a signer cancel %s whose apply is queued', (_, operation, change) => {
      const state = resolveAllowlistDrawerState(queuedApply(operation), MOCK_VIEWERS.signer, 'Treasury')

      expect(state).toMatchObject({ action: 'review', cancel: { change, action: 'cancel', disabled: false } })
    })

    it('should let a proposer cancel a change whose apply is queued, next to the transaction link', () => {
      const state = resolveAllowlistDrawerState(queuedApply('update'), MOCK_VIEWERS.proposer, 'Treasury')

      expect(state).toMatchObject({ action: 'copy-link', cancel: { action: 'cancel', disabled: false } })
    })

    it('should still offer the cancel, when the queued apply has every signature', () => {
      const policy = { ...queuedApply('update'), confirmationsSubmitted: 2 }

      const state = resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury')

      expect(state).toMatchObject({ action: 'review', cancel: { action: 'cancel', disabled: false } })
    })

    it.each([
      ['an edit', 'update', 'edit'],
      ['a removal', 'remove', 'removal'],
    ] as const)(
      'should still offer the cancel of %s, when its fully signed apply waits for a lower nonce',
      (_, operation, change) => {
        const policy = { ...queuedApply(operation), confirmationsSubmitted: 2 }

        const state = resolveAllowlistDrawerState(
          policy,
          MOCK_VIEWERS.signer,
          'Treasury',
          undefined,
          Date.now(),
          '1 minute',
          true,
        )

        expect(state).toMatchObject({
          action: 'review',
          waitsForLowerNonce: true,
          cancel: { change, action: 'cancel', disabled: false },
        })
      },
    )

    it('should disable the cancel of a queued apply with the reason, when the wallet can not start it', () => {
      const state = resolveAllowlistDrawerState(queuedApply('update'), MOCK_VIEWERS.nonSigner, 'Treasury')

      expect(state).toMatchObject({
        action: 'copy-link',
        cancel: { disabled: true, helper: 'Only signers and proposers of this Safe account can cancel the edit.' },
      })
    })

    it('should offer no cancel of a queued apply, when no wallet is connected', () => {
      const state = resolveAllowlistDrawerState(queuedApply('update'), MOCK_VIEWERS.disconnected, 'Treasury')

      expect(state).not.toHaveProperty('cancel')
    })

    it('should offer no cancel, when the queued transaction is the request itself', () => {
      const policy = mockPendingAllowlist({ operation: 'update', step: 'request' })

      const state = resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury')

      expect(state).not.toHaveProperty('cancel')
    })

    it('should offer no cancel, when the window of the queued apply closed', () => {
      const policy = { ...queuedApply('update'), expiresAt: mockExpiredPendingAllowlist().expiresAt }

      const state = resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury')

      expect(state).toMatchObject({ kind: 'closed' })
      expect(state).not.toHaveProperty('cancel')
    })
  })
})

const CANCELLED_CHANGES = [
  ['an edit', mockAllowlistChangePending(), 'update', 'edit'],
  ['a removal', mockAllowlistRemovalScheduled(), 'remove', 'removal'],
] as const

describe('resolveAllowlistDrawerState for a queued cancel', () => {
  const resolveCancel = (cancel: AllowlistCancelRow, viewer: Viewer, isBehindLowerNonce?: LowerNonceCheck) =>
    resolveAllowlistDrawerState(cancel, viewer, 'Treasury', undefined, Date.now(), '1 minute', isBehindLowerNonce)

  it.each(CANCELLED_CHANGES)(
    'should, when the cancel of %s waits for the signature of the viewer, name the change it stops and send them to review it',
    (_, change, operation, name) => {
      const state = resolveCancel(mockAllowlistCancel(change), MOCK_VIEWERS.signer)

      expect(state).toEqual({
        kind: 'pending',
        operation,
        action: 'review',
        bannerTitle: `The current rules still apply. The ${name} is cancelled once this transaction is executed.`,
        bannerLine2: `Sign and execute the transaction to cancel the ${name}.`,
        signed: 1,
        required: 2,
      })
    },
  )

  it.each(CANCELLED_CHANGES)(
    'should, when the cancel of %s has every signature and is next in the queue, tell to execute it',
    (_, change, __, name) => {
      const cancel = mockAllowlistCancel(change, { confirmationsSubmitted: 2 })

      const state = resolveCancel(cancel, MOCK_VIEWERS.nonSigner, false)

      expect(state).toMatchObject({
        action: 'review',
        bannerLine2: `Execute the transaction to cancel the ${name}.`,
      })
    },
  )

  it('should, when a fully signed cancel waits for a lower nonce, tell to execute those first and hold the review', () => {
    const cancel = mockAllowlistCancel(mockAllowlistChangePending(), { confirmationsSubmitted: 2 })

    const state = resolveCancel(cancel, MOCK_VIEWERS.signer, true)

    expect(state).toMatchObject({
      action: 'review',
      waitsForLowerNonce: true,
      bannerTitle: 'The current rules still apply. The edit is cancelled once this transaction is executed.',
      bannerLine2: 'First execute the transactions with a lower nonce in the queue of Treasury.',
      helper: 'Transactions with a lower nonce must be executed first.',
    })
  })

  it('should offer the transaction link to a signer who has already signed the cancel', () => {
    const state = resolveCancel(mockAllowlistCancel(mockAllowlistChangePending()), MOCK_VIEWERS.signerWhoSigned)

    expect(state).toMatchObject({ action: 'copy-link', bannerLine2: expect.stringMatching(/^You've signed\./) })
  })

  it('should ask a viewer without a wallet to connect a signer of the Safe', () => {
    const state = resolveCancel(mockAllowlistCancel(mockAllowlistChangePending()), MOCK_VIEWERS.disconnected)

    expect(state).toMatchObject({ action: 'connect', helper: 'Connect a signer wallet of Treasury to sign.' })
  })

  it('should offer no cancel of the cancel itself', () => {
    const state = resolveCancel(mockAllowlistCancel(mockAllowlistChangePending()), MOCK_VIEWERS.signer)

    expect(state).not.toHaveProperty('cancel')
  })

  it.each(CANCELLED_CHANGES)(
    'should, once the cancel of %s is executed, say the change is cancelled',
    (_, change, operation, name) => {
      const cancel = { ...mockAllowlistCancel(change), status: 'activating' as const }

      expect(resolveCancel(cancel, MOCK_VIEWERS.signer)).toEqual({
        kind: 'closed',
        operation,
        action: 'none',
        bannerTitle: 'The transaction was executed.',
        bannerLine2: `The ${name} is cancelled. It can take a moment to show here.`,
      })
    },
  )
})

describe('withGuardRemovalCheck', () => {
  const removeGuardStateOf = (viewer: Viewer) =>
    resolveAllowlistDrawerState(mockAllowlistAwaitingGuardRemoval(), viewer, 'Treasury')

  it.each([
    [
      'another module guard would be removed too',
      'other-module-guard',
      "This Safe account has another module guard, which this would remove too. Remove the transaction guard in the Safe's settings instead.",
    ],
    [
      'another transaction guard would be removed too',
      'other-transaction-guard',
      "This Safe account has another transaction guard, which this would remove too. Remove the module guard in the Safe's settings instead.",
    ],
    [
      'only other guards are left in the slots',
      'other-guards',
      'The guard is removed. It can take a moment to show here.',
    ],
    ['the guard slots are still being read', 'loading', 'Checking the guards on this Safe account…'],
    [
      'the guard slots could not be read',
      'failed',
      "Couldn't check the guards on this Safe account. Reload to try again.",
    ],
  ] as const)('should disable Remove guard and say why, when %s', (_, check, helper) => {
    expect(withGuardRemovalCheck(removeGuardStateOf(MOCK_VIEWERS.signer), check)).toMatchObject({
      action: 'remove-guard',
      disabled: true,
      helper,
    })
  })

  it('should leave Remove guard enabled, when the guard slots hold no other guard', () => {
    const state = removeGuardStateOf(MOCK_VIEWERS.signer)

    expect(withGuardRemovalCheck(state, 'ok')).toBe(state)
  })

  it('should keep the reason of a wallet that cannot start the removal, when another guard would be removed too', () => {
    expect(withGuardRemovalCheck(removeGuardStateOf(MOCK_VIEWERS.nonSigner), 'other-module-guard')).toMatchObject({
      disabled: true,
      helper: 'Only signers and proposers of this Safe account can remove the guard.',
    })
  })

  it('should leave an allowlist that is not waiting for the guard removal as it is, when another guard is set', () => {
    const state = resolveAllowlistDrawerState(mockActiveAllowlist(), MOCK_VIEWERS.signer, 'Treasury')

    expect(withGuardRemovalCheck(state, 'other-module-guard')).toBe(state)
  })

  it('should still offer to connect a wallet, when no wallet is connected and another guard would be removed too', () => {
    const state = removeGuardStateOf(MOCK_VIEWERS.disconnected)

    expect(withGuardRemovalCheck(state, 'other-module-guard')).toBe(state)
    expect(state).toMatchObject({ action: 'connect', disabled: false })
  })
})
