import type { QueueTxAlert, QueueTxConflicts } from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import { isMultisigExecutionInfo } from '@/utils/transaction-guards'
import { getSignedProgress } from '../../SignersTooltip/utils'
import { getBlockedByHint, getNonce, WARNING_LABELS } from '../../utils'
import type { NativeCurrency, QueueTxEntry } from '../types'
import { getTxHeadline } from './headline'

const sameScope = (a: QueueTxEntry, b: QueueTxEntry): boolean => a.scopeKey === b.scopeKey

/** The transactions of the same Safe and chain at a nonce, the preferred status first */
const atNonce = (entry: QueueTxEntry, all: QueueTxEntry[], nonce: number): QueueTxEntry[] =>
  all.filter((other) => sameScope(entry, other) && getNonce(other.item.transaction) === nonce)

export const getConflicts = (args: {
  entry: QueueTxEntry
  all: QueueTxEntry[]
  native?: NativeCurrency
  onOpen: (txId: string) => void
}): QueueTxConflicts => {
  const { entry, all, onOpen } = args
  const tx = entry.item.transaction
  const nonce = getNonce(tx)
  const { nextNonce, nextStatus } = entry
  const behind = nonce !== undefined && nextNonce !== undefined && nonce > nextNonce
  const blockers = behind ? atNonce(entry, all, nextNonce) : []
  const blocker = blockers.find((other) => other.status === nextStatus) ?? blockers[0]

  return {
    runsAfter: behind
      ? {
          nonce: nextNonce,
          earlier: nonce - nextNonce,
          blocked: entry.status !== 'sign',
          // The footer hint says why; the row only names the blocker
          detail: blocker
            ? getTxHeadline(blocker.item.transaction, args.native)
            : getBlockedByHint(nextNonce, nextStatus),
          onOpen: blocker ? () => onOpen(blocker.item.transaction.id) : undefined,
        }
      : undefined,
    sameNonce:
      nonce === undefined
        ? []
        : atNonce(entry, all, nonce)
            .filter((other) => other.item.transaction.id !== tx.id)
            .map((other) => {
              const info = other.item.transaction.executionInfo
              return {
                id: other.item.transaction.id,
                nonce,
                label: getTxHeadline(other.item.transaction, args.native),
                signatures: isMultisigExecutionInfo(info)
                  ? getSignedProgress(info.confirmationsSubmitted, info.confirmationsRequired)
                  : '',
                onOpen: () => onOpen(other.item.transaction.id),
              }
            }),
  }
}

/**
 * The first nonce between the Safe's and this one that nothing in the queue uses: it stops every later transaction.
 * Only told when the whole, unfiltered queue is loaded, else the nonce may simply be on a page not fetched.
 * Nonces below the lowest queued one are skipped: just after an execution the Safe's nonce can lag the queue.
 */
export const getMissingNonce = (args: {
  entry: QueueTxEntry
  all: QueueTxEntry[]
  safeNonce?: number
  isComplete: boolean
}): number | undefined => {
  const nonce = getNonce(args.entry.item.transaction)
  if (!args.isComplete || nonce === undefined || args.safeNonce === undefined) return undefined
  const used = new Set(
    args.all
      .filter((other) => sameScope(args.entry, other))
      .map((other) => getNonce(other.item.transaction))
      .filter((other) => other !== undefined),
  )
  const lowest = Math.min(...used)
  for (let candidate = Math.max(args.safeNonce, lowest); candidate < nonce; candidate++) {
    if (!used.has(candidate)) return candidate
  }
  return undefined
}

export const getAlerts = (args: { warnings: string[]; missingNonce?: number }): QueueTxAlert[] => {
  const { warnings, missingNonce } = args
  return [
    ...(missingNonce !== undefined
      ? [
          {
            id: 'missing-nonce',
            tone: 'warning' as const,
            title: `#${missingNonce} has no proposal`,
            description: `Nothing after #${missingNonce} can execute until a transaction uses that nonce.`,
          },
        ]
      : []),
    ...(warnings.includes(WARNING_LABELS.expired)
      ? [
          {
            id: WARNING_LABELS.expired,
            tone: 'warning' as const,
            title: WARNING_LABELS.expired,
            description: 'It can no longer fill. Reject or delete it to free the nonce.',
          },
        ]
      : []),
  ]
}
