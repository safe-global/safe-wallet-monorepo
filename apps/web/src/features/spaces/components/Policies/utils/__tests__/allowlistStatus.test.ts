import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { MOCK_SAFES, mockPendingPolicy } from '../../../../public/utils/policies'
import {
  MOCK_CHANGE_ROOT,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockFailedAllowlist,
  mockPartlyEnabledAllowlist,
  mockPendingAllowlist,
  mockProcessingAllowlist,
  mockUnenforcedAllowlist,
} from '../../../../public/utils/allowlistPolicies'
import {
  applyTxOutcome,
  getAllowlistOutcome,
  getAllowlistStatus,
  getApplyStage,
  hasChangeInProgress,
  isExpiredChange,
} from '../allowlistStatus'

const NOW_SECONDS = 1_800_000_000
const NOW_MS = NOW_SECONDS * 1_000
const HOUR = 3_600
const DAY = 24 * HOUR

const scheduledEdit = (window: { appliesAt: number; expiresAt: number }) => ({
  ...mockAllowlistChangePending(),
  scheduledChange: { operation: 'update' as const, root: MOCK_CHANGE_ROOT, ...window },
})

const editInDelay = () => scheduledEdit({ appliesAt: NOW_SECONDS + HOUR, expiresAt: NOW_SECONDS + 7 * DAY })

const expiredEdit = () => scheduledEdit({ appliesAt: NOW_SECONDS - 8 * DAY, expiresAt: NOW_SECONDS - DAY })

describe('getAllowlistStatus', () => {
  it('should, when a setup waits for signatures, read setup and pending with the signatures it has', () => {
    const setup = mockPendingAllowlist({
      appliesOnExecution: true,
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
    })

    const status = getAllowlistStatus(setup, NOW_MS)

    expect(status).toEqual({
      state: 'setup-pending',
      change: 'setup',
      label: 'Pending · 1/2',
      variant: 'warning',
      tooltip: 'Waiting for signatures: 1 of 2.',
    })
  })

  it('should, when a setup has every signature, read setup and ready to execute', () => {
    const setup = mockPendingAllowlist({
      appliesOnExecution: true,
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
    })

    const status = getAllowlistStatus(setup, NOW_MS)

    expect(status).toEqual({
      state: 'setup-ready-to-execute',
      change: 'setup',
      label: 'Ready to execute',
      variant: 'info',
      tooltip: 'All signatures are in. Waiting for execution.',
    })
  })

  it('should, when no change waits, read active alone with no tooltip', () => {
    const status = getAllowlistStatus(mockActiveAllowlist(), NOW_MS)

    expect(status).toStrictEqual({
      state: 'active',
      change: undefined,
      label: 'Active',
      variant: 'success',
      tooltip: undefined,
    })
  })

  it('should, when no slot holds the guard, read not enforced', () => {
    const status = getAllowlistStatus(mockUnenforcedAllowlist(), NOW_MS)

    expect(status).toMatchObject({ state: 'unenforced', label: 'Not enforced', variant: 'secondary' })
    expect(status.change).toBeUndefined()
  })

  it('should, when only the module guard slot is empty, read partially enforced and say that module transactions skip the allowlist', () => {
    const status = getAllowlistStatus(mockPartlyEnabledAllowlist('module'), NOW_MS)

    expect(status).toStrictEqual({
      state: 'partly-enforced',
      change: undefined,
      label: 'Partially enforced',
      variant: 'warning',
      tooltip:
        "The Safe policy guard isn't set as the module guard, so transactions sent through modules skip the allowlist.",
    })
  })

  it('should, when only the transaction guard slot is empty, read partially enforced and say that the owners can still send anything', () => {
    const status = getAllowlistStatus(mockPartlyEnabledAllowlist('transaction'), NOW_MS)

    expect(status).toStrictEqual({
      state: 'partly-enforced',
      change: undefined,
      label: 'Partially enforced',
      variant: 'warning',
      tooltip:
        "The Safe policy guard isn't set as the transaction guard, so the owners can still send any token to any address.",
    })
  })

  it('should, when the request of an edit waits for signatures, read edit and pending', () => {
    const edit = mockPendingAllowlist({
      operation: 'update',
      step: 'request',
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toMatchObject({ state: 'edit-pending', change: 'edit', label: 'Pending · 1/2', variant: 'warning' })
  })

  it('should, when the request of an edit has every signature, read edit and ready to execute', () => {
    const edit = mockPendingAllowlist({
      operation: 'update',
      step: 'request',
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toMatchObject({
      state: 'edit-ready-to-execute',
      change: 'edit',
      label: 'Ready to execute',
      variant: 'info',
    })
  })

  it('should, when an edit waits out the delay, read edit and in delay and say from when and until when it can be applied', () => {
    const edit = {
      ...mockActiveAllowlist(),
      scheduledChange: { operation: 'update', appliesAt: NOW_SECONDS + HOUR, expiresAt: NOW_SECONDS + 7 * DAY },
    } as const

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toEqual({
      state: 'edit-in-delay',
      change: 'edit',
      label: 'In delay',
      variant: 'warning',
      tooltip: 'Can be applied in 1 hour, from Jan 15, 09:00 UTC. Expires on Jan 22, 08:00 UTC.',
    })
  })

  it('should, when the delay of an edit is over, read edit and ready to apply and say that nothing happens by itself', () => {
    const edit = {
      ...mockActiveAllowlist(),
      scheduledChange: { operation: 'update', appliesAt: NOW_SECONDS - HOUR, expiresAt: NOW_SECONDS + 6 * DAY },
    } as const

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toEqual({
      state: 'edit-ready-to-apply',
      change: 'edit',
      label: 'Ready to apply',
      variant: 'info',
      tooltip: 'A signer must apply it by Jan 21, 08:00 UTC. Nothing happens by itself.',
    })
  })

  it('should, when the apply of an edit waits for signatures, read edit and apply pending and say until when to execute it', () => {
    const edit = mockPendingAllowlist({
      operation: 'update',
      step: 'apply',
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + 6 * DAY,
    })

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toEqual({
      state: 'edit-apply-pending',
      change: 'edit',
      label: 'Apply pending · 1/2',
      variant: 'warning',
      tooltip: 'Waiting for signatures: 1 of 2. Execute it by Jan 21, 08:00 UTC.',
    })
  })

  it('should, when the apply of an edit has every signature, read edit and apply ready to execute', () => {
    const edit = mockPendingAllowlist({
      operation: 'update',
      step: 'apply',
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toMatchObject({
      state: 'edit-apply-ready-to-execute',
      change: 'edit',
      label: 'Apply ready to execute',
      variant: 'info',
    })
  })

  it('should, when an edit was not applied in time, read edit and expired and say the current rules stay', () => {
    const edit = {
      ...mockActiveAllowlist(),
      scheduledChange: { operation: 'update', appliesAt: NOW_SECONDS - 8 * DAY, expiresAt: NOW_SECONDS - DAY },
    } as const

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toEqual({
      state: 'edit-expired',
      change: 'edit',
      label: 'Expired',
      variant: 'secondary',
      tooltip: 'It was not applied in time. The current rules stay in force.',
    })
  })

  it('should, when the request of a removal waits for signatures, read removal and pending', () => {
    const removal = mockPendingAllowlist({
      operation: 'remove',
      step: 'request',
      confirmationsSubmitted: 1,
      confirmationsRequired: 3,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({
      state: 'removal-pending',
      change: 'removal',
      label: 'Pending · 1/3',
      variant: 'warning',
    })
  })

  it('should, when the request of a removal has every signature, read removal and ready to execute', () => {
    const removal = mockPendingAllowlist({
      operation: 'remove',
      step: 'request',
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({ state: 'removal-ready-to-execute', change: 'removal', label: 'Ready to execute' })
  })

  it('should, when a removal waits out the delay, read removal and in delay', () => {
    const removal = {
      ...mockActiveAllowlist(),
      scheduledChange: { operation: 'remove', appliesAt: NOW_SECONDS + HOUR, expiresAt: NOW_SECONDS + 7 * DAY },
    } as const

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({
      state: 'removal-in-delay',
      change: 'removal',
      label: 'In delay',
      variant: 'warning',
    })
  })

  it('should, when the delay of a removal is over, read removal and ready to apply', () => {
    const removal = {
      ...mockActiveAllowlist(),
      scheduledChange: { operation: 'remove', appliesAt: NOW_SECONDS - HOUR, expiresAt: NOW_SECONDS + 6 * DAY },
    } as const

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({
      state: 'removal-ready-to-apply',
      change: 'removal',
      label: 'Ready to apply',
      variant: 'info',
    })
  })

  it('should, when the apply of a removal waits for signatures, read removal and apply pending', () => {
    const removal = mockPendingAllowlist({
      operation: 'remove',
      step: 'apply',
      confirmationsSubmitted: 0,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({ state: 'removal-apply-pending', change: 'removal', label: 'Apply pending · 0/2' })
  })

  it('should, when the apply of a removal has every signature, read removal and apply ready to execute', () => {
    const removal = mockPendingAllowlist({
      operation: 'remove',
      step: 'apply',
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS + DAY,
    })

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({
      state: 'removal-apply-ready-to-execute',
      change: 'removal',
      label: 'Apply ready to execute',
    })
  })

  it('should, when a removal was not applied in time, read removal and expired', () => {
    const removal = {
      ...mockActiveAllowlist(),
      scheduledChange: { operation: 'remove', appliesAt: NOW_SECONDS - 8 * DAY, expiresAt: NOW_SECONDS - DAY },
    } as const

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({
      state: 'removal-expired',
      change: 'removal',
      label: 'Expired',
      variant: 'secondary',
    })
  })

  it("should, when the applied removal waits for the guard to come off, read guard removal and pending with none of the Safe's signatures", () => {
    const status = getAllowlistStatus(mockAllowlistAwaitingGuardRemoval(), NOW_MS, 2)

    expect(status).toEqual({
      state: 'guard-removal-pending',
      change: 'guard-removal',
      label: 'Pending · 0/2',
      variant: 'warning',
      tooltip: "Waiting for a signer to remove the guard. Until then, this Safe account can't send anything.",
    })
  })

  it('should, when the guard that waits to come off is only in the module slot, say that modules are blocked', () => {
    const status = getAllowlistStatus(mockAllowlistAwaitingGuardRemoval({ missingGuardSlot: 'transaction' }), NOW_MS)

    expect(status.tooltip).toBe(
      "Waiting for a signer to remove the guard. Until then, modules can't send anything from this Safe account.",
    )
  })

  it("should, when the Safe's threshold is not known yet, read guard removal and pending without signatures", () => {
    const status = getAllowlistStatus(mockAllowlistAwaitingGuardRemoval(), NOW_MS)

    expect(status).toMatchObject({ change: 'guard-removal', label: 'Pending' })
  })

  it('should, when the guard removal waits for signatures, read guard removal and pending with the signatures it has', () => {
    const guardRemoval = mockPendingAllowlist({
      operation: 'remove',
      step: 'remove-guard',
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
    })

    const status = getAllowlistStatus(guardRemoval, NOW_MS)

    expect(status).toMatchObject({ state: 'guard-removal-pending', change: 'guard-removal', label: 'Pending · 1/2' })
  })

  it('should, when the guard removal has every signature, read guard removal and ready to execute', () => {
    const guardRemoval = mockPendingAllowlist({
      operation: 'remove',
      step: 'remove-guard',
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
    })

    const status = getAllowlistStatus(guardRemoval, NOW_MS)

    expect(status).toMatchObject({
      state: 'guard-removal-ready-to-execute',
      change: 'guard-removal',
      label: 'Ready to execute',
      variant: 'info',
    })
  })

  it('should, when the executed apply of an edit is not served yet, read edit and processing', () => {
    const executed = { ...mockPendingAllowlist({ operation: 'update', step: 'apply' }), status: 'activating' } as const

    const status = getAllowlistStatus(executed, NOW_MS)

    expect(status).toEqual({
      state: 'processing',
      change: 'edit',
      label: 'Processing',
      variant: 'warning',
      tooltip: 'The transaction is executed. It can take a moment to show here.',
    })
  })

  it('should, when an executed setup is not served yet, read setup and processing', () => {
    const executed = { ...mockPendingAllowlist({ appliesOnExecution: true }), status: 'activating' } as const

    const status = getAllowlistStatus(executed, NOW_MS)

    expect(status).toMatchObject({ state: 'processing', change: 'setup', label: 'Processing' })
  })

  it('should, when the setup transaction failed, read setup and failed', () => {
    const failed = { ...mockPendingAllowlist({ appliesOnExecution: true }), status: 'failed' } as const

    const status = getAllowlistStatus(failed, NOW_MS)

    expect(status).toMatchObject({ state: 'failed', change: 'setup', label: 'Failed', variant: 'destructive' })
  })

  it('should, when the signing window of an edit request closed, read edit and expired and say it can no longer be signed', () => {
    const edit = mockPendingAllowlist({ operation: 'update', step: 'request', expiresAt: NOW_SECONDS - HOUR })

    const status = getAllowlistStatus(edit, NOW_MS)

    expect(status).toEqual({
      state: 'edit-expired',
      change: 'edit',
      label: 'Expired',
      variant: 'secondary',
      tooltip: 'It can no longer be signed. The current rules stay in force.',
    })
  })

  it('should, when the apply window of a queued removal closed, read removal and expired', () => {
    const removal = mockPendingAllowlist({ operation: 'remove', step: 'apply', expiresAt: NOW_SECONDS - HOUR })

    const status = getAllowlistStatus(removal, NOW_MS)

    expect(status).toMatchObject({ state: 'removal-expired', change: 'removal', label: 'Expired' })
  })
})

describe('getAllowlistOutcome', () => {
  it('should, when the row is processing, read its transaction as executed', () => {
    expect(getAllowlistOutcome(mockProcessingAllowlist(), NOW_MS)).toBe('executed')
  })

  it('should, when the row failed, read its transaction as failed', () => {
    expect(getAllowlistOutcome(mockFailedAllowlist(), NOW_MS)).toBe('failed')
  })

  it.each(['replaced', 'deleted'] as const)('should, when a failed row was %s, name that reason', (reason) => {
    expect(getAllowlistOutcome(mockFailedAllowlist(), NOW_MS, reason)).toBe(reason)
  })

  it('should, when a reason is given for a row that has not failed, ignore it', () => {
    const queued = mockPendingAllowlist({ step: 'request', expiresAt: NOW_SECONDS + DAY })

    expect(getAllowlistOutcome(queued, NOW_MS, 'deleted')).toBeUndefined()
  })

  it('should, when the signing window of a queued request has closed, read it as expired', () => {
    expect(getAllowlistOutcome(mockPendingAllowlist({ step: 'request', expiresAt: NOW_SECONDS }), NOW_MS)).toBe(
      'expired',
    )
  })

  it('should, while the signing window is open or unknown, read no outcome', () => {
    expect(getAllowlistOutcome(mockPendingAllowlist({ expiresAt: NOW_SECONDS + 1 }), NOW_MS)).toBeUndefined()
    expect(getAllowlistOutcome(mockPendingAllowlist({ expiresAt: undefined }), NOW_MS)).toBeUndefined()
    expect(getAllowlistOutcome(mockActiveAllowlist(), NOW_MS)).toBeUndefined()
  })
})

describe('applyTxOutcome', () => {
  it.each([
    ['executed', 'activating'],
    ['failed', 'failed'],
    ['replaced', 'failed'],
    ['deleted', 'failed'],
  ] as const)('should, when the transaction was %s, give the row the %s status', (outcome, status) => {
    expect(applyTxOutcome(mockPendingAllowlist(), outcome).status).toBe(status)
  })

  it('should, when the outcome is unknown or read from the row itself, keep the row as it is', () => {
    const queued = mockPendingAllowlist()

    expect(applyTxOutcome(queued, undefined)).toBe(queued)
    expect(applyTxOutcome(queued, 'expired')).toBe(queued)
  })
})

describe('getApplyStage', () => {
  const change = { appliesAt: NOW_SECONDS, expiresAt: NOW_SECONDS + DAY }

  it('should, when the delay is not over, read waiting', () => {
    expect(getApplyStage(change, NOW_MS - 1)).toBe('waiting')
  })

  it('should, from the moment the delay is over, read ready', () => {
    expect(getApplyStage(change, NOW_MS)).toBe('ready')
  })

  it('should, from the moment the apply window closes, read expired', () => {
    expect(getApplyStage(change, (NOW_SECONDS + DAY) * 1_000)).toBe('expired')
  })

  it('should, when the change has no end to its apply window, stay ready', () => {
    expect(getApplyStage({ appliesAt: NOW_SECONDS }, (NOW_SECONDS + 365 * DAY) * 1_000)).toBe('ready')
  })
})

describe('getAllowlistStatus of a cancel row', () => {
  it('should, when the cancel of an edit waits for signatures, read cancel edit and pending with the signatures it has', () => {
    const cancel = mockAllowlistCancel(editInDelay(), {
      operation: 'update',
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
    })

    const status = getAllowlistStatus(cancel, NOW_MS)

    expect(status).toEqual({
      state: 'cancel-pending',
      change: 'cancel-edit',
      label: 'Pending · 1/2',
      variant: 'warning',
      tooltip: 'Cancel waiting for signatures: 1 of 2.',
    })
  })

  it('should, when a proposer queued the cancel and no signer signed it yet, read pending with none of the signatures', () => {
    const cancel = mockAllowlistCancel(editInDelay(), { confirmationsSubmitted: 0, confirmationsRequired: 2 })

    const status = getAllowlistStatus(cancel, NOW_MS)

    expect(status).toMatchObject({
      state: 'cancel-pending',
      label: 'Pending · 0/2',
      tooltip: 'Cancel waiting for signatures: 0 of 2.',
    })
  })

  it('should, when the cancel has every signature, read ready to execute and say it waits for execution', () => {
    const cancel = mockAllowlistCancel(editInDelay(), {
      operation: 'update',
      confirmationsSubmitted: 2,
      confirmationsRequired: 2,
    })

    const status = getAllowlistStatus(cancel, NOW_MS)

    expect(status).toEqual({
      state: 'cancel-ready-to-execute',
      change: 'cancel-edit',
      label: 'Ready to execute',
      variant: 'info',
      tooltip: 'Cancel waiting for execution.',
    })
  })

  it('should, when the executed cancel is not served yet, read processing and say the cancel is executed', () => {
    const executed = { ...mockAllowlistCancel(editInDelay(), { operation: 'update' }), status: 'activating' } as const

    const status = getAllowlistStatus(executed, NOW_MS)

    expect(status).toEqual({
      state: 'processing',
      change: 'cancel-edit',
      label: 'Processing',
      variant: 'warning',
      tooltip: 'The cancel is executed. It can take a moment to show here.',
    })
  })

  it('should, when the cancel transaction failed, read failed and say nothing changed', () => {
    const failed = { ...mockAllowlistCancel(editInDelay(), { operation: 'remove' }), status: 'failed' } as const

    const status = getAllowlistStatus(failed, NOW_MS)

    expect(status).toEqual({
      state: 'failed',
      change: 'cancel-removal',
      label: 'Failed',
      variant: 'destructive',
      tooltip: 'The transaction failed. Nothing changed on this account.',
    })
  })

  it.each([
    ['an edit', 'update', 'cancel-edit'],
    ['a first allowlist', 'create', 'cancel-edit'],
    ['a removal', 'remove', 'cancel-removal'],
  ] as const)('should, when the cancel stops %s (%s), tag the row %s', (_, operation, change) => {
    const cancel = mockAllowlistCancel(editInDelay(), { operation })

    expect(getAllowlistStatus(cancel, NOW_MS).change).toBe(change)
  })

  it('should, when the row carries a signing window that closed, still read pending, as a cancel never expires', () => {
    const cancel = mockAllowlistCancel(expiredEdit(), {
      confirmationsSubmitted: 1,
      confirmationsRequired: 2,
      expiresAt: NOW_SECONDS - HOUR,
    })

    const status = getAllowlistStatus(cancel, NOW_MS)

    expect(status).toMatchObject({
      state: 'cancel-pending',
      label: 'Pending · 1/2',
      tooltip: 'Cancel waiting for signatures: 1 of 2.',
    })
  })
})

describe('isExpiredChange', () => {
  it('should, when a requested edit was not applied in time, say the change expired', () => {
    expect(isExpiredChange(expiredEdit(), NOW_MS)).toBe(true)
  })

  it('should, when the signing window of a queued removal request closed, say the change expired', () => {
    const removal = mockPendingAllowlist({ operation: 'remove', step: 'request', expiresAt: NOW_SECONDS - HOUR })

    expect(isExpiredChange(removal, NOW_MS)).toBe(true)
  })

  it('should, while a requested edit waits out the delay, say the change has not expired', () => {
    expect(isExpiredChange(editInDelay(), NOW_MS)).toBe(false)
  })

  it('should, when the row shows the rules in force alone, say no change expired', () => {
    expect(isExpiredChange(mockActiveAllowlist(), NOW_MS)).toBe(false)
  })

  it('should, when the row is the cancel of an expired edit, say the cancel itself has not expired', () => {
    expect(isExpiredChange(mockAllowlistCancel(expiredEdit()), NOW_MS)).toBe(false)
  })
})

describe('hasChangeInProgress', () => {
  it('should, when the Safe lists only the allowlist in force, find no change in progress', () => {
    const inForce = mockActiveAllowlist()

    expect(hasChangeInProgress([inForce], inForce, NOW_MS)).toBe(false)
  })

  it('should, when another row of the Safe shows an edit that waits out the delay, find a change in progress', () => {
    const inForce = mockActiveAllowlist()

    expect(hasChangeInProgress([inForce, editInDelay()], inForce, NOW_MS)).toBe(true)
  })

  it('should, when another row of the Safe shows a queued request, find a change in progress', () => {
    const inForce = mockActiveAllowlist()
    const request = mockPendingAllowlist({
      safe: inForce.safe,
      operation: 'update',
      step: 'request',
      expiresAt: NOW_SECONDS + DAY,
    })

    expect(hasChangeInProgress([inForce, request], inForce, NOW_MS)).toBe(true)
  })

  it('should, when the only other row of the Safe shows an expired edit, find no change in progress', () => {
    const inForce = mockActiveAllowlist()

    expect(hasChangeInProgress([inForce, expiredEdit()], inForce, NOW_MS)).toBe(false)
  })

  it('should, when the Safe lists an expired edit and the cancel queued for it, find no change in progress', () => {
    const inForce = mockActiveAllowlist()
    const expired = expiredEdit()
    const policies: Policy[] = [inForce, expired, mockAllowlistCancel(expired)]

    expect(hasChangeInProgress(policies, inForce, NOW_MS)).toBe(false)
  })

  it('should, when the Safe lists an edit that waits out the delay and the cancel queued for it, find a change in progress', () => {
    const inForce = mockActiveAllowlist()
    const waiting = editInDelay()
    const policies: Policy[] = [inForce, waiting, mockAllowlistCancel(waiting)]

    expect(hasChangeInProgress(policies, inForce, NOW_MS)).toBe(true)
  })

  it('should, when the changes and their cancel belong to another Safe, find no change in progress', () => {
    const inForce = mockActiveAllowlist()
    const elsewhere = { ...editInDelay(), safe: MOCK_SAFES.payroll }
    const policies: Policy[] = [inForce, elsewhere, mockAllowlistCancel(elsewhere)]

    expect(hasChangeInProgress(policies, inForce, NOW_MS)).toBe(false)
  })

  it('should, when the same address on another chain has a change that waits, find no change in progress', () => {
    const inForce = mockActiveAllowlist()
    const otherChain = { ...editInDelay(), safe: { ...inForce.safe, chainId: MOCK_SAFES.payroll.chainId } }

    expect(hasChangeInProgress([inForce, otherChain], inForce, NOW_MS)).toBe(false)
  })

  it('should, when the only other row of the Safe is a queued spending limit, find no change in progress', () => {
    const inForce = mockActiveAllowlist()

    expect(hasChangeInProgress([inForce, mockPendingPolicy({ safe: inForce.safe })], inForce, NOW_MS)).toBe(false)
  })
})
