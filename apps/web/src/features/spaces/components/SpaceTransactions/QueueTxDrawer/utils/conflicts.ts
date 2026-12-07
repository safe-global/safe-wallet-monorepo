import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Operation } from '@safe-global/store/gateway/types'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import type {
  QueueTxAlert,
  QueueTxConflicts,
  QueueTxSecurityIssue,
  QueueTxSeverity,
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

const CONFIRMATION_POLICY_CHANGES = ['ADD_OWNER', 'REMOVE_OWNER', 'CHANGE_THRESHOLD']

const sameScope = (a: QueueTxEntry, b: QueueTxEntry): boolean => a.scopeKey === b.scopeKey

/** The transactions of the same Safe and chain at a nonce, the preferred status first */
const atNonce = (entry: QueueTxEntry, all: QueueTxEntry[], nonce: number): QueueTxEntry[] =>
  all.filter((other) => sameScope(entry, other) && getNonce(other.item.transaction) === nonce)

/** What the transaction waits on and competes with */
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

const SEVERITY_ORDER: Record<QueueTxSeverity, number> = { critical: 0, warning: 1, info: 2, ok: 3 }

// Copy follows components/transactions/Warning and the queue row's warnings
const WARNING_ISSUES: Partial<Record<string, Omit<QueueTxSecurityIssue, 'id'>>> = {
  [WARNING_LABELS.imitation]: {
    severity: 'critical',
    title: WARNING_LABELS.imitation,
    description: 'It looks like an earlier transaction but sends somewhere else. Check every address before signing.',
    row: 'To',
    tag: 'Lookalike',
  },
  [WARNING_LABELS.untrustedToken]: {
    severity: 'warning',
    title: 'Unverified token',
    description: "The token isn't on the default token list. Check its address before signing.",
    row: 'Amount',
    tag: 'Unverified',
  },
  [WARNING_LABELS.unknownNetwork]: {
    severity: 'warning',
    title: 'Unknown network',
    description: "The destination network isn't one this app supports. Funds sent there may be hard to reach.",
    row: 'To',
    tag: 'Unknown',
  },
  [WARNING_LABELS.policyChange]: {
    severity: 'warning',
    title: 'Changes who controls funds',
    description:
      'A module, guard, fallback handler or new implementation can move funds or block transactions without the usual signatures.',
  },
  [WARNING_LABELS.toSelf]: {
    severity: 'info',
    title: 'Sends to this Safe',
    description: 'The recipient is this Safe account.',
    row: 'To',
    tag: 'This Safe',
  },
}

/** Every security finding the drawer knows about, most severe first */
export const getSecurityIssues = (args: {
  entry: QueueTxEntry
  warnings: string[]
  details?: TransactionDetails
  untrustedFallbackHandler?: boolean
  /** Being signed or executed from this browser: the transaction details hide "untrusted" then too */
  isPending?: boolean
}): QueueTxSecurityIssue[] => {
  const { txInfo } = args.entry.item.transaction
  const { details } = args
  const execution = isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  const issues: QueueTxSecurityIssue[] = args.warnings.flatMap((warning) => {
    const issue = WARNING_ISSUES[warning]
    return issue ? [{ id: warning, ...issue }] : []
  })
  // Severities match the transaction details warnings (components/transactions/Warning)
  if (details?.txData?.operation === Operation.DELEGATE) {
    issues.push(
      details.txData.trustedDelegateCallTarget
        ? {
            id: 'delegate',
            severity: 'ok',
            title: 'Delegate call',
            description: 'It calls a contract that will be able to modify this Safe account. Safe trusts it.',
          }
        : {
            id: 'delegate',
            severity: 'warning',
            title: 'Unexpected delegate call',
            description: 'It calls a contract that will be able to modify this Safe account.',
            link: { href: HelpCenterArticle.UNEXPECTED_DELEGATE_CALL, label: 'Learn more' },
          },
    )
  }
  if (execution && !execution.trusted && !args.isPending) {
    issues.push({
      id: 'untrusted',
      severity: 'critical',
      title: 'Untrusted transaction',
      description:
        'It is unsigned and could have been created by anyone. Only sign it if you trust the source of the link.',
    })
  }
  if (isSettingsChangeTxInfo(txInfo) && CONFIRMATION_POLICY_CHANGES.includes(txInfo.settingsInfo?.type ?? '')) {
    issues.push({
      id: 'policy',
      severity: 'warning',
      title: 'Confirmation policy change',
      description: 'It changes who signs or how many signatures a transaction needs. Check it before signing.',
    })
  }
  if (args.untrustedFallbackHandler) {
    issues.push({
      id: 'untrusted-fallback-handler',
      severity: 'warning',
      title: 'Unofficial fallback handler',
      description: 'It sets a fallback handler Safe has not reviewed.',
    })
  }
  return issues.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
}

/** Queue problems at the top of the drawer: a missing nonce, an expired order. Security findings go in `issues`. */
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
