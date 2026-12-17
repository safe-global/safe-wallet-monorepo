import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { isAwaitingExecution } from '@/utils/transaction-guards'
import { getBlockedBy, getBlockedByHint, getNonce, getSignHint } from '../../utils'

export const EXPIRED_HINT = 'This order expired. Reject or delete it to free the nonce.'
export const BLOCKED_HINT = 'It can execute once the earlier nonces have.'

/** The footer's main action: the one the queue row offers, in the same order of precedence */
export type DrawerAction =
  | { kind: 'pending' }
  | { kind: 'expired'; hint: string }
  | { kind: 'nonceTaken'; nonce: number }
  | { kind: 'goTo'; nonce: number; hint: string }
  /** Blocked behind a nonce the drawer doesn't know, as for a row only the filtered table has */
  | { kind: 'blocked'; hint: string }
  | { kind: 'execute' }
  | { kind: 'sign'; hint?: string }

export const getDrawerAction = (args: {
  tx: Transaction
  status: QueueStatus
  nextNonce?: number
  nextStatus?: QueueStatus
  signedOther?: boolean
  /** This browser is signing or executing it */
  pending: boolean
  expired: boolean
  /** Another transaction at its nonce is executing */
  nonceTaken: boolean
}): DrawerAction => {
  const { tx, status, nextNonce } = args
  const nonce = getNonce(tx)
  if (args.pending) {
    return { kind: 'pending' }
  }
  if (args.expired) {
    return { kind: 'expired', hint: EXPIRED_HINT }
  }
  if (args.nonceTaken && nonce !== undefined) {
    return { kind: 'nonceTaken', nonce }
  }
  const blockedBy = getBlockedBy(status, nonce, nextNonce)
  if (blockedBy !== undefined) {
    return { kind: 'goTo', nonce: blockedBy, hint: getBlockedByHint(blockedBy, args.nextStatus) }
  }
  if (status === 'blocked') {
    return { kind: 'blocked', hint: BLOCKED_HINT }
  }
  if (isAwaitingExecution(tx.txStatus)) {
    return { kind: 'execute' }
  }
  return { kind: 'sign', hint: getSignHint({ tx, status, nextNonce, signedOther: args.signedOther }) }
}

/** The footer's hint: what the action can't say itself */
export const getActionHint = (action: DrawerAction): string | undefined =>
  action.kind === 'expired' || action.kind === 'goTo' || action.kind === 'blocked' ? action.hint : undefined
