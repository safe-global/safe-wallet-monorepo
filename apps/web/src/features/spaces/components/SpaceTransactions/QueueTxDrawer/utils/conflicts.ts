import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Operation } from '@safe-global/store/gateway/types'
import type {
  QueueTxAlert,
  QueueTxConflicts,
  QueueTxConflictsSummary,
  QueueTxFlag,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import {
  isMultisigDetailedExecutionInfo,
  isMultisigExecutionInfo,
  isSettingsChangeTxInfo,
} from '@/utils/transaction-guards'
import { getSignedProgress } from '../../SignersTooltip/utils'
import { getBlockedByHint, getNonce, WARNING_LABELS } from '../../utils'
import type { NativeCurrency, QueueTxEntry } from '../types'
import { getTxHeadline } from './headline'

// Flag copy follows components/transactions/Warning
const DELEGATE_HINT = 'This transaction calls a smart contract that will be able to modify your Safe account.'
const CONFIRMATION_POLICY_CHANGES = ['ADD_OWNER', 'REMOVE_OWNER', 'CHANGE_THRESHOLD']

const sameScope = (a: QueueTxEntry, b: QueueTxEntry): boolean => a.scopeKey === b.scopeKey

/** The transactions of the same Safe and chain at a nonce, the preferred status first */
const atNonce = (entry: QueueTxEntry, all: QueueTxEntry[], nonce: number): QueueTxEntry[] =>
  all.filter((other) => sameScope(entry, other) && getNonce(other.item.transaction) === nonce)

/** Risk flags, as the transaction warning chips name them */
export const getFlags = (entry: QueueTxEntry, warnings: string[], details?: TransactionDetails): QueueTxFlag[] => {
  const { txInfo } = entry.item.transaction
  const flags: QueueTxFlag[] = []
  const execution = isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  if (execution && !execution.trusted) {
    flags.push({
      key: 'untrusted',
      label: 'Untrusted transaction',
      variant: 'warning',
      hint: 'This transaction is unsigned and could have been created by anyone. To avoid phishing, only sign it if you trust the source of the link.',
    })
  }
  if (details?.txData?.operation === Operation.DELEGATE) {
    flags.push(
      details.txData.trustedDelegateCallTarget
        ? { key: 'delegate', label: 'Delegate call', variant: 'success', hint: DELEGATE_HINT }
        : { key: 'delegate', label: 'Unexpected delegate call', variant: 'warning', hint: DELEGATE_HINT },
    )
  }
  if (isSettingsChangeTxInfo(txInfo) && CONFIRMATION_POLICY_CHANGES.includes(txInfo.settingsInfo?.type ?? '')) {
    flags.push({
      key: 'policy',
      label: 'Confirmation policy change',
      variant: 'warning',
      hint: 'This transaction potentially alters the number of confirmations required to execute a transaction. Please verify before signing.',
    })
  }
  if (warnings.includes(WARNING_LABELS.policyChange)) {
    flags.push({
      key: 'control',
      label: WARNING_LABELS.policyChange,
      variant: 'warning',
      hint: 'A module, guard, fallback handler or new implementation can move funds or block transactions without the usual signatures.',
    })
  }
  return flags
}

/** The section header: what it waits on first, then a competing option, then how many flags */
const getSummary = (
  entry: QueueTxEntry,
  { runsAfter, sameNonce, flags }: Omit<QueueTxConflicts, 'summary'>,
): QueueTxConflictsSummary | undefined => {
  if (runsAfter) {
    // A signer can sign ahead of the earlier nonce; only executing waits on it
    const label = entry.status === 'sign' ? `Runs after #${runsAfter.nonce}` : `Blocked by #${runsAfter.nonce}`
    return { kind: 'chip', label, tone: 'warning' }
  }
  if (sameNonce.length > 0) return { kind: 'text', label: 'Conflict', tone: 'warning' }
  if (flags.length === 0) return undefined
  return {
    kind: 'text',
    label: `${flags.length} ${flags.length === 1 ? 'flag' : 'flags'}`,
    tone: flags.some((flag) => flag.variant === 'warning') ? 'warning' : undefined,
  }
}

/** What the transaction waits on and competes with, and its risk flags */
export const getConflicts = (args: {
  entry: QueueTxEntry
  all: QueueTxEntry[]
  warnings: string[]
  details?: TransactionDetails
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

  const conflicts: Omit<QueueTxConflicts, 'summary'> = {
    runsAfter: behind
      ? {
          nonce: nextNonce,
          earlier: nonce - nextNonce,
          detail: blocker
            ? `${getTxHeadline(blocker.item.transaction, args.native)} · ${getBlockedByHint(nextNonce, nextStatus)}`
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
    flags: getFlags(entry, args.warnings, args.details),
  }
  return { ...conflicts, summary: getSummary(entry, conflicts) }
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

const WARNING_ALERTS: Partial<Record<string, Omit<QueueTxAlert, 'id' | 'title'>>> = {
  [WARNING_LABELS.imitation]: {
    tone: 'error',
    description: 'It looks like an earlier transaction but sends somewhere else. Check every address before signing.',
  },
  [WARNING_LABELS.untrustedToken]: {
    tone: 'warning',
    description: "The token isn't on the default token list. Check its address before signing.",
  },
  [WARNING_LABELS.unknownNetwork]: {
    tone: 'warning',
    description: "The destination network isn't one this app supports. Funds sent there may be hard to reach.",
  },
  [WARNING_LABELS.expired]: {
    tone: 'warning',
    description: 'It can no longer fill. Reject or delete it to free the nonce.',
  },
  [WARNING_LABELS.toSelf]: { tone: 'info', description: 'The recipient is this Safe account.' },
}

/** Urgent problems at the top of the drawer: a missing nonce, an unofficial fallback handler, then the row's warnings */
export const getAlerts = (args: {
  warnings: string[]
  missingNonce?: number
  untrustedFallbackHandler?: boolean
}): QueueTxAlert[] => {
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
    ...(args.untrustedFallbackHandler
      ? [
          {
            id: 'untrusted-fallback-handler',
            tone: 'warning' as const,
            title: 'Unofficial fallback handler',
            description: 'This transaction sets an unofficial fallback handler.',
          },
        ]
      : []),
    ...warnings.flatMap((warning) => {
      const alert = WARNING_ALERTS[warning]
      return alert ? [{ id: warning, title: warning, ...alert }] : []
    }),
  ]
}
