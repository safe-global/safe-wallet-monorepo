import { MOCK_VIEWERS } from '../../../../public/utils/policies'
import {
  mockActivatingAllowlist,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistChangePending,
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
import { resolveAllowlistDrawerState } from '../resolveState'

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
      true,
    )

    expect(state).toMatchObject({
      action: 'remove',
      disabled: true,
      helper: "A change to this allowlist is in progress. Wait until it's done to make another.",
    })
  })

  it('should, when only the transaction guard slot is empty, say the allowlist is not applied and offer no action', () => {
    expect(
      resolveAllowlistDrawerState(mockPartlyEnabledAllowlist('transaction'), MOCK_VIEWERS.signer, 'Treasury'),
    ).toEqual({
      kind: 'unenforced',
      action: 'none',
      bannerTitle: 'Safe policy guard only partly enabled',
      bannerLine2:
        "Allowlist not applied: the Safe policy guard isn't set as the transaction guard, so transactions signed by the owners skip it.",
    })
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
        true,
      )

      expect(state).toEqual({
        kind: 'active',
        action: 'manage',
        disabled: true,
        helper: "A change to this allowlist is in progress. Wait until it's done to make another.",
      })
    },
  )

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

  it.each([
    ['a new allowlist', mockActivatingAllowlist(), 'create'],
    ['an edit', mockAllowlistChangePending(), 'update'],
  ] as const)('should offer a disabled apply while %s waits out the delay', (_, policy, operation) => {
    expect(resolveAllowlistDrawerState(policy, MOCK_VIEWERS.signer, 'Treasury')).toEqual({
      kind: 'scheduled',
      operation,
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
  ] as const)('should, for a %s, resolve a request whose delay is over', (_, viewer, expected) => {
    expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist(), viewer, 'Treasury')).toEqual({
      kind: 'ready-to-apply',
      operation: 'create',
      ...expected,
    })
  })

  it('should, when the wallet is a proposer, let it apply a request whose delay is over', () => {
    expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist(), MOCK_VIEWERS.proposer, 'Treasury')).toEqual({
      kind: 'ready-to-apply',
      operation: 'create',
      action: 'apply',
      disabled: false,
      helper: 'Any signer or proposer can start this transaction.',
    })
  })

  it('should, when it is not known yet whether the wallet is a proposer, disable applying without a reason', () => {
    const viewer = { ...MOCK_VIEWERS.nonSigner, isProposer: undefined }

    expect(resolveAllowlistDrawerState(mockReadyToApplyAllowlist(), viewer, 'Treasury')).toEqual({
      kind: 'ready-to-apply',
      operation: 'create',
      action: 'apply',
      disabled: true,
      helper: undefined,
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

  it.each([
    ['create', 'To use an allowlist, set it up again.'],
    ['update', 'To make these changes, edit the allowlist again.'],
  ] as const)('should offer to discard a %s request whose apply window closed', (operation, helper) => {
    expect(
      resolveAllowlistDrawerState(mockExpiredRequestAllowlist(operation), MOCK_VIEWERS.signer, 'Treasury'),
    ).toEqual({ kind: 'expired-request', operation, action: 'discard', helper })
  })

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
})
