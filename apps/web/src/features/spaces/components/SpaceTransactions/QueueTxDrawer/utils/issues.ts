import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Operation } from '@safe-global/store/gateway/types'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import type {
  QueueTxSecurityIssue,
  QueueTxSeverity,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { isMultisigDetailedExecutionInfo, isSettingsChangeTxInfo } from '@/utils/transaction-guards'
import { WARNING_LABELS } from '../../utils'
import { getSwapRecipient } from './recipient'
import type { QueueTxEntry } from '../types'

type Finding = Omit<QueueTxSecurityIssue, 'blocking'>

const CONFIRMATION_POLICY_CHANGES = ['ADD_OWNER', 'REMOVE_OWNER', 'CHANGE_THRESHOLD']

const SEVERITY_ORDER: Record<QueueTxSeverity, number> = { critical: 0, warning: 1, info: 2, ok: 3 }

// Titles, severities and copy follow components/transactions/Warning and the queue row warnings
const WARNING_FINDINGS: Partial<Record<string, Omit<Finding, 'id' | 'title'>>> = {
  [WARNING_LABELS.imitation]: {
    severity: 'critical',
    description: 'It looks like an earlier transaction but sends somewhere else. Check every address before signing.',
    row: 'to',
    tag: 'Lookalike',
  },
  [WARNING_LABELS.untrustedToken]: {
    severity: 'warning',
    description: "The token isn't on the default token list. Check its address before signing.",
    row: 'amount',
    tag: 'Unverified',
  },
  [WARNING_LABELS.unknownNetwork]: {
    severity: 'warning',
    description: "The destination network isn't one this app supports. Funds sent there may be hard to reach.",
    row: 'to',
    tag: 'Unknown',
  },
  [WARNING_LABELS.policyChange]: {
    severity: 'warning',
    description:
      'A module, guard, fallback handler or new implementation can move funds or block transactions without the usual signatures.',
  },
  [WARNING_LABELS.toSelf]: {
    severity: 'info',
    description: 'The recipient is this Safe account.',
    row: 'to',
    tag: 'This Safe',
  },
}

const getDelegateFinding = (txData: TransactionDetails['txData']): Finding | undefined => {
  if (txData?.operation !== Operation.DELEGATE) {
    return undefined
  }
  return txData.trustedDelegateCallTarget
    ? {
        id: 'delegate',
        severity: 'ok',
        title: 'Delegate call',
        description: 'This transaction calls a smart contract that will be able to modify your Safe account.',
      }
    : {
        id: 'delegate',
        severity: 'warning',
        title: 'Unexpected delegate call',
        description: 'This transaction calls a smart contract that will be able to modify your Safe account.',
        link: { href: HelpCenterArticle.UNEXPECTED_DELEGATE_CALL, label: 'Learn more' },
      }
}

const OTHER_RECIPIENT_FINDING: Finding = {
  id: 'other-recipient',
  severity: 'warning',
  title: 'Recipient is another account',
  description: 'What this swap buys goes to another address, not this Safe. Check the recipient to avoid losing funds.',
  row: 'to',
  tag: 'Not this Safe',
}

const UNTRUSTED_FINDING: Finding = {
  id: 'untrusted',
  severity: 'critical',
  title: 'Untrusted transaction',
  description:
    'This transaction is unsigned and could have been created by anyone. To avoid phishing, only sign it if you trust the source of the link.',
}

const POLICY_FINDING: Finding = {
  id: 'policy',
  severity: 'warning',
  title: 'Confirmation policy change',
  description:
    'This transaction potentially alters the number of confirmations required to execute a transaction. Please verify before signing.',
}

const UNTRUSTED_FALLBACK_HANDLER_FINDING: Finding = {
  id: 'untrusted-fallback-handler',
  severity: 'warning',
  title: 'Unofficial fallback handler',
  description:
    'This transaction sets an unofficial fallback handler. Proceed with caution: ensure the fallback handler address is trusted and secure. If unsure, do not proceed.',
}

const getWarningFindings = (warnings: string[]): Finding[] =>
  warnings.flatMap((warning) => {
    const finding = WARNING_FINDINGS[warning]
    return finding ? [{ id: warning, title: warning, ...finding }] : []
  })

const isUntrusted = (details: TransactionDetails | undefined, isPending?: boolean): boolean => {
  const execution = isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  return !!execution && !execution.trusted && !isPending
}

const isConfirmationPolicyChange = (txInfo: QueueTxEntry['item']['transaction']['txInfo']): boolean =>
  isSettingsChangeTxInfo(txInfo) && CONFIRMATION_POLICY_CHANGES.includes(txInfo.settingsInfo?.type ?? '')

export const getSecurityIssues = (args: {
  entry: QueueTxEntry
  warnings: string[]
  details?: TransactionDetails
  untrustedFallbackHandler?: boolean
  /** The transaction details hide "untrusted" while this browser signs or executes it */
  isPending?: boolean
}): QueueTxSecurityIssue[] => {
  const flagged: Array<[boolean | undefined, Finding]> = [
    [isUntrusted(args.details, args.isPending), UNTRUSTED_FINDING],
    [isConfirmationPolicyChange(args.entry.item.transaction.txInfo), POLICY_FINDING],
    [args.untrustedFallbackHandler, UNTRUSTED_FALLBACK_HANDLER_FINDING],
    [
      getSwapRecipient(args.entry.item.transaction.txInfo, args.entry.safeAddress)?.isSafe === false,
      OTHER_RECIPIENT_FINDING,
    ],
  ]
  const delegate = getDelegateFinding(args.details?.txData)
  const findings: Finding[] = [
    ...getWarningFindings(args.warnings),
    ...(delegate ? [delegate] : []),
    ...flagged.flatMap(([isFlagged, finding]) => (isFlagged ? [finding] : [])),
  ]

  return findings
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
    .map((finding) => ({ ...finding, blocking: finding.severity === 'critical' || finding.severity === 'warning' }))
}

export const isSecurityOpen = (issues: QueueTxSecurityIssue[]): boolean =>
  issues.some((issue) => issue.severity === 'critical')
