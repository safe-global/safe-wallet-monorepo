import type {
  PendingPolicyOperation,
  PendingSpendingLimitPolicy,
  QueuedSpendingLimitPolicy,
  SpendingLimitPolicy,
} from '../types'
import {
  ACTIVE_CONNECT_HELPER,
  CONNECT_TO_SIGN_LINE,
  NOT_A_SIGNER_HELPER,
  PENDING_BANNER_TITLE,
  PENDING_OUTCOME_TITLE,
  UNENFORCED_BANNER_LINE,
  UNENFORCED_BANNER_TITLE,
  UNENFORCED_CONNECT_HELPER,
  UNENFORCED_NOT_A_SIGNER_HELPER,
  connectHelper,
  executeLine,
  outcomeLine,
  signedAndWaitingLine,
  signAndExecuteLine,
} from './messages'

export type Viewer = {
  address?: string
  isSigner: boolean
  /** Undefined until the proposers of the Safe have loaded. */
  isProposer?: boolean
  /** Undefined until the queued transaction has loaded. */
  hasSigned?: boolean
}

export type ActiveDrawerState = {
  kind: 'active'
  action: 'manage' | 'connect'
  disabled: boolean
  helper?: string
}

export type UnenforcedDrawerState = {
  kind: 'unenforced'
  action: 'enable' | 'connect'
  disabled: boolean
  bannerTitle: string
  bannerLine2: string
  helper?: string
}

export type PendingDrawerState = {
  kind: 'pending'
  operation: PendingPolicyOperation
  action: 'review' | 'connect' | 'copy-link'
  bannerTitle: string
  bannerLine2?: string
  helper?: string
  signed: number
  required: number
}

/** What became of a queued transaction that has left the queue. */
export type PendingTxOutcome = 'executed' | 'failed' | 'replaced' | 'deleted'

export type ClosedDrawerState = {
  kind: 'closed'
  operation: PendingPolicyOperation
  action: 'none'
  bannerTitle: string
  bannerLine2: string
}

export type SpendingLimitDrawerState =
  ActiveDrawerState | UnenforcedDrawerState | PendingDrawerState | ClosedDrawerState

export type ActiveDrawerPolicy = SpendingLimitPolicy & { status: 'active' }

export type DrawerPolicy = ActiveDrawerPolicy | QueuedSpendingLimitPolicy

/** A disabled module enforces nothing, so the only action is enabling it again. */
const resolveUnenforced = (viewer: Viewer): UnenforcedDrawerState => {
  const base = {
    kind: 'unenforced',
    bannerTitle: UNENFORCED_BANNER_TITLE,
    bannerLine2: UNENFORCED_BANNER_LINE,
  } as const

  if (!viewer.address) {
    return { ...base, action: 'connect', disabled: false, helper: UNENFORCED_CONNECT_HELPER }
  }
  if (!viewer.isSigner) {
    return { ...base, action: 'enable', disabled: true, helper: UNENFORCED_NOT_A_SIGNER_HELPER }
  }

  return { ...base, action: 'enable', disabled: false }
}

const resolveActive = (viewer: Viewer): ActiveDrawerState => {
  if (!viewer.address) {
    return { kind: 'active', action: 'connect', disabled: false, helper: ACTIVE_CONNECT_HELPER }
  }
  if (!viewer.isSigner) {
    return { kind: 'active', action: 'manage', disabled: true, helper: NOT_A_SIGNER_HELPER }
  }

  return { kind: 'active', action: 'manage', disabled: false }
}

const resolvePending = (policy: PendingSpendingLimitPolicy, viewer: Viewer, safeName: string): PendingDrawerState => {
  const base = {
    kind: 'pending',
    operation: policy.operation,
    bannerTitle: PENDING_BANNER_TITLE[policy.operation],
    signed: policy.confirmationsSubmitted,
    required: policy.confirmationsRequired,
  } as const

  if (!viewer.address) {
    return { ...base, action: 'connect', bannerLine2: CONNECT_TO_SIGN_LINE, helper: connectHelper(safeName) }
  }

  // Anyone can execute a fully signed Safe transaction, so this outranks the signer checks below.
  if (policy.confirmationsSubmitted >= policy.confirmationsRequired) {
    return { ...base, action: 'review', bannerLine2: executeLine(policy.operation) }
  }

  if (!viewer.isSigner) {
    return { ...base, action: 'copy-link' }
  }

  if (viewer.hasSigned === undefined) {
    return { ...base, action: 'review' }
  }

  if (viewer.hasSigned) {
    const missing = policy.confirmationsRequired - policy.confirmationsSubmitted

    return { ...base, action: 'copy-link', bannerLine2: signedAndWaitingLine(missing) }
  }

  return { ...base, action: 'review', bannerLine2: signAndExecuteLine(policy.operation) }
}

const resolveClosed = (policy: PendingSpendingLimitPolicy, outcome: PendingTxOutcome): ClosedDrawerState => ({
  kind: 'closed',
  operation: policy.operation,
  action: 'none',
  bannerTitle: PENDING_OUTCOME_TITLE[outcome],
  bannerLine2: outcomeLine(outcome, policy.operation),
})

export const resolveSpendingLimitDrawerState = (
  policy: DrawerPolicy,
  viewer: Viewer,
  safeName: string,
  outcome?: PendingTxOutcome,
): SpendingLimitDrawerState => {
  if (policy.status === 'pending') {
    return outcome ? resolveClosed(policy, outcome) : resolvePending(policy, viewer, safeName)
  }

  return policy.enabled ? resolveActive(viewer) : resolveUnenforced(viewer)
}
