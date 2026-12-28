import type { GuardCheckResult } from '@safe-global/utils/services/policy-guard'
import {
  CommonSharedStatus,
  RecipientStatus,
  Severity,
  StatusGroup,
  type AnalysisResult,
  type RecipientAnalysisResults,
  type StatusGroupType,
} from '@safe-global/utils/features/safe-shield/types'
import { checksumAddress, sameAddress } from '@safe-global/utils/utils/addresses'
import type { GuardVerdict, RefusedTransfer } from '../hooks/useGuardPolicyChecks'
import type { GuardedTransfer } from './toGuardedTransaction'

type AllowlistResult = AnalysisResult<StatusGroupType<StatusGroup.RECIPIENT_ALLOWLIST>>
type BlockedVerdict = Extract<GuardVerdict, { status: 'blocked' }>
type RecipientGroups = RecipientAnalysisResults[string]

const ALLOWED: AllowlistResult = {
  severity: Severity.OK,
  type: RecipientStatus.ON_ALLOWLIST,
  title: 'On the recipient allowlist',
  description: 'This recipient is on the recipient allowlist.',
}

const NOT_ALLOWED: AllowlistResult = {
  severity: Severity.CRITICAL,
  type: RecipientStatus.NOT_ON_ALLOWLIST,
  title: 'Not on the recipient allowlist',
  description: 'This recipient is not on the recipient allowlist for this token. The transaction will fail.',
}

const CHECK_FAILED: AllowlistResult = {
  severity: Severity.WARN,
  type: CommonSharedStatus.FAILED,
  title: 'Recipient allowlist check failed',
  description: 'Safe Shield could not check the recipient allowlist. Review before processing.',
}

const UNSUPPORTED_REASONS: Record<string, string> = {
  NonZeroGasPrice: 'This transaction includes a gas refund, which the recipient allowlist does not allow.',
  NonZeroSafeTxGas:
    'This transaction sets a Safe gas limit other than 0, which the recipient allowlist does not allow.',
}
const OTHER_REASON = 'The recipient allowlist does not allow this transaction.'

const blockedBecause = (reason: string): AllowlistResult => ({
  severity: Severity.CRITICAL,
  type: RecipientStatus.BLOCKED_BY_ALLOWLIST,
  title: 'Blocked by the recipient allowlist',
  description: `${reason} The transaction will fail.`,
})

const describeReason = (refusal: GuardCheckResult): string =>
  (refusal.status === 'unsupported' && UNSUPPORTED_REASONS[refusal.reason]) || OTHER_REASON

const toRefusedTransferResult = ({ method, refusal }: RefusedTransfer): AllowlistResult => {
  if (method === 'transferFrom' || method === 'safeTransferFrom') {
    return blockedBecause(`The recipient allowlist does not allow ${method}.`)
  }
  return refusal.status === 'unsupported' ? blockedBecause(describeReason(refusal)) : NOT_ALLOWED
}

const isAmong = (transfers: GuardedTransfer[], recipient: string): boolean =>
  transfers.some((transfer) => sameAddress(transfer.recipient, recipient))

/** The refusal must stay visible, so it goes to the unchecked recipients, or to all when every transfer is allowed. */
const getResultWithoutRefusedTransfer = (
  recipient: string,
  { refusal, uncheckedTransfers }: BlockedVerdict,
): AllowlistResult => {
  const isOnlyUncheckedSuspect = uncheckedTransfers.length > 0 && refusal.status !== 'unsupported'
  return isOnlyUncheckedSuspect && !isAmong(uncheckedTransfers, recipient)
    ? ALLOWED
    : blockedBecause(describeReason(refusal))
}

const toAllowlistResult = (recipient: string, verdict: GuardVerdict): AllowlistResult => {
  if (verdict.status === 'failed') {
    return CHECK_FAILED
  }
  if (verdict.status === 'allowed') {
    return ALLOWED
  }
  const refused = verdict.refusedTransfers.find((transfer) => sameAddress(transfer.recipient, recipient))
  if (refused) {
    return toRefusedTransferResult(refused)
  }
  if (verdict.refusedTransfers.length === 0) {
    return getResultWithoutRefusedTransfer(recipient, verdict)
  }
  return isAmong(verdict.uncheckedTransfers, recipient) ? CHECK_FAILED : ALLOWED
}

/** Whether the guard lets every transfer to this recipient through, also when it refuses the transaction as a whole. */
const isRecipientAllowed = (recipient: string, verdict: GuardVerdict): boolean =>
  verdict.status === 'allowed' ||
  (verdict.status === 'blocked' &&
    !isAmong(verdict.refusedTransfers, recipient) &&
    !isAmong(verdict.uncheckedTransfers, recipient))

const FAMILIARITY_WARNINGS: readonly string[] = [
  RecipientStatus.UNKNOWN_RECIPIENT,
  RecipientStatus.NEW_RECIPIENT,
  RecipientStatus.LOW_ACTIVITY,
]

const withoutFamiliarityWarnings = (groups: RecipientGroups): RecipientGroups => {
  const kept = Object.entries(groups).map(([group, results]) => [
    group,
    Array.isArray(results) ? results.filter(({ type }) => !FAMILIARITY_WARNINGS.includes(type)) : results,
  ])
  return Object.fromEntries(kept.filter(([, results]) => !Array.isArray(results) || results.length > 0))
}

const withAllowlistResult = (groups: RecipientGroups, recipient: string, verdict: GuardVerdict): RecipientGroups => {
  const { [StatusGroup.ADDRESS_POISONING]: poisoning, ...others } = groups
  return {
    // The first result leads the card on a severity tie
    ...(poisoning && { [StatusGroup.ADDRESS_POISONING]: poisoning }),
    [StatusGroup.RECIPIENT_ALLOWLIST]: [toAllowlistResult(recipient, verdict)],
    ...(isRecipientAllowed(recipient, verdict) ? withoutFamiliarityWarnings(others) : others),
  }
}

/** The refusal of a blocked transaction whose recipients are not checked, in the shape of an analysis. */
export const getTransactionRefusal = ({ refusal }: BlockedVerdict): RecipientAnalysisResults => ({
  '0x': { [StatusGroup.RECIPIENT_ALLOWLIST]: [blockedBecause(describeReason(refusal))] },
})

/** Adds the allowlist's result on each recipient of the transfers to the recipient analysis. */
export const addAllowlistResults = (
  analysis: RecipientAnalysisResults | undefined,
  transfers: GuardedTransfer[],
  verdict: GuardVerdict,
): RecipientAnalysisResults => {
  const isRecipient = (address: string) => transfers.some(({ recipient }) => sameAddress(recipient, address))
  const isFailureOnly = (groups: RecipientGroups) => Object.keys(groups).every((group) => group === StatusGroup.COMMON)
  const entries = Object.entries(analysis ?? {})
  // A failed analysis is filed under the Safe, which must not count as one more recipient
  const failures = entries.filter(([address, groups]) => !isRecipient(address) && isFailureOnly(groups))
  const failure: RecipientGroups = Object.assign({}, ...failures.map(([, groups]) => groups))

  const next = Object.fromEntries(entries.filter((entry) => !failures.includes(entry)))
  for (const { recipient } of transfers) {
    const address = Object.keys(next).find((key) => sameAddress(key, recipient)) ?? checksumAddress(recipient)
    next[address] = withAllowlistResult({ ...failure, ...next[address] }, recipient, verdict)
  }
  return next
}
