import uniq from 'lodash/uniq'
import uniqBy from 'lodash/uniqBy'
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
type TransactionResult = AnalysisResult<StatusGroupType<StatusGroup.TRANSACTION_ALLOWLIST>>
type BlockedVerdict = Extract<GuardVerdict, { status: 'blocked' }>
type RecipientGroups = RecipientAnalysisResults[string]
export type TokenSymbolLookup = (transfer: GuardedTransfer) => string | undefined

const listFormat = new Intl.ListFormat('en')

/** The symbols of the transferred tokens, or undefined when one of them is unknown. */
const nameTokens = (transfers: GuardedTransfer[], getSymbol: TokenSymbolLookup): string | undefined => {
  const symbols = uniq(transfers.map(getSymbol))
  return symbols.every((symbol) => symbol !== undefined) ? listFormat.format(symbols) : undefined
}

const describeTokens = (transfers: GuardedTransfer[], getSymbol: TokenSymbolLookup): string =>
  nameTokens(transfers, getSymbol) ??
  (uniqBy(transfers, ({ call }) => call.to.toLowerCase()).length > 1 ? 'these tokens' : 'this token')

const allowedFor = (transfers: GuardedTransfer[], getSymbol: TokenSymbolLookup): AllowlistResult => ({
  severity: Severity.OK,
  type: RecipientStatus.ON_ALLOWLIST,
  title: 'On the recipient allowlist',
  description: `This Safe account can send ${describeTokens(transfers, getSymbol)} to this address.`,
})

const notAllowedFor = (transfers: GuardedTransfer[], getSymbol: TokenSymbolLookup): AllowlistResult => ({
  severity: Severity.CRITICAL,
  type: RecipientStatus.NOT_ON_ALLOWLIST,
  title: 'Not on the recipient allowlist',
  description: `The recipient allowlist of this Safe account does not allow ${describeTokens(transfers, getSymbol)} to this address. The transaction will fail.`,
  tokens: nameTokens(transfers, getSymbol),
})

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
const REFUSED_ACTION =
  'This batch includes an action that is not a transfer to an allowed recipient. The recipient allowlist does not allow it, so the whole transaction will fail.'
const BLOCKED_TITLE = 'Blocked by the recipient allowlist'

const failsBecause = (reason: string): string => `${reason} The transaction will fail.`

const blockedBecause = (reason: string): AllowlistResult => ({
  severity: Severity.CRITICAL,
  type: RecipientStatus.BLOCKED_BY_ALLOWLIST,
  title: BLOCKED_TITLE,
  description: failsBecause(reason),
})

const getKnownReason = (refusal: GuardCheckResult): string | undefined =>
  refusal.status === 'unsupported' ? UNSUPPORTED_REASONS[refusal.reason] : undefined

const describeReason = (refusal: GuardCheckResult): string => getKnownReason(refusal) ?? OTHER_REASON

const describeTransactionRefusal = ({ refusal, refusedOtherCalls }: BlockedVerdict): string =>
  refusedOtherCalls.length > 0 && !getKnownReason(refusal) ? REFUSED_ACTION : failsBecause(describeReason(refusal))

const isPulled = ({ method }: GuardedTransfer): boolean => method === 'transferFrom' || method === 'safeTransferFrom'

const toRefusedTransfersResult = (refused: RefusedTransfer[], getSymbol: TokenSymbolLookup): AllowlistResult => {
  const [first] = refused
  if (isPulled(first)) {
    return blockedBecause(`The recipient allowlist does not allow ${first.method}.`)
  }
  if (first.refusal.status === 'unsupported') {
    return blockedBecause(describeReason(first.refusal))
  }
  return notAllowedFor(
    refused.filter((transfer) => !isPulled(transfer)),
    getSymbol,
  )
}

const sentTo = <T extends GuardedTransfer>(recipient: string, transfers: T[]): T[] =>
  transfers.filter((transfer) => sameAddress(transfer.recipient, recipient))

/** Whether the refusal is unexplained and an unchecked transfer can be the cause. */
const isUncheckedTransferSuspect = ({ refusal, uncheckedTransfers, refusedOtherCalls }: BlockedVerdict): boolean =>
  uncheckedTransfers.length > 0 && refusal.status !== 'unsupported' && refusedOtherCalls.length === 0

/** Whether neither a refused nor an unchecked transfer accounts for the refusal, so no recipient is to blame. */
const isNoRecipientToBlame = (verdict: BlockedVerdict): boolean =>
  verdict.refusedTransfers.length === 0 && !isUncheckedTransferSuspect(verdict)

const toTransactionResult = (verdict: GuardVerdict): TransactionResult | undefined => {
  if (verdict.status !== 'blocked') {
    return undefined
  }
  return verdict.refusedOtherCalls.length > 0 || isNoRecipientToBlame(verdict)
    ? {
        severity: Severity.CRITICAL,
        type: RecipientStatus.TRANSACTION_BLOCKED_BY_ALLOWLIST,
        title: BLOCKED_TITLE,
        description: describeTransactionRefusal(verdict),
      }
    : undefined
}

const toBlockedVerdictResult = (
  recipient: string,
  transfers: GuardedTransfer[],
  verdict: BlockedVerdict,
  getSymbol: TokenSymbolLookup,
): AllowlistResult | undefined => {
  const refused = sentTo(recipient, verdict.refusedTransfers)
  if (refused.length > 0) {
    return toRefusedTransfersResult(refused, getSymbol)
  }
  if (isNoRecipientToBlame(verdict)) {
    return undefined
  }
  if (sentTo(recipient, verdict.uncheckedTransfers).length === 0) {
    return allowedFor(sentTo(recipient, transfers), getSymbol)
  }
  return verdict.refusedTransfers.length > 0 ? CHECK_FAILED : blockedBecause(OTHER_REASON)
}

const toAllowlistResult = (
  recipient: string,
  transfers: GuardedTransfer[],
  verdict: GuardVerdict,
  getSymbol: TokenSymbolLookup,
): AllowlistResult | undefined => {
  if (verdict.status === 'failed') {
    return CHECK_FAILED
  }
  return verdict.status === 'allowed'
    ? allowedFor(sentTo(recipient, transfers), getSymbol)
    : toBlockedVerdictResult(recipient, transfers, verdict, getSymbol)
}

/** Whether the guard lets every transfer to this recipient through, also when it refuses the transaction as a whole. */
const isRecipientAllowed = (recipient: string, verdict: GuardVerdict): boolean =>
  verdict.status === 'allowed' ||
  (verdict.status === 'blocked' &&
    sentTo(recipient, verdict.refusedTransfers).length === 0 &&
    sentTo(recipient, verdict.uncheckedTransfers).length === 0)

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

type AllowlistResults = { recipientResult?: AllowlistResult; transactionResult?: TransactionResult }

const withAllowlistResults = (
  groups: RecipientGroups,
  { recipientResult, transactionResult }: AllowlistResults,
  isAllowed: boolean,
): RecipientGroups => {
  const { [StatusGroup.ADDRESS_POISONING]: poisoning, ...others } = groups
  return {
    // The first result leads the card on a severity tie
    ...(poisoning && { [StatusGroup.ADDRESS_POISONING]: poisoning }),
    ...(recipientResult && { [StatusGroup.RECIPIENT_ALLOWLIST]: [recipientResult] }),
    ...(transactionResult && { [StatusGroup.TRANSACTION_ALLOWLIST]: [transactionResult] }),
    ...(isAllowed ? withoutFamiliarityWarnings(others) : others),
  }
}

/** Adds the allowlist's result on each recipient of the transfers to the recipient analysis. */
export const addAllowlistResults = (
  analysis: RecipientAnalysisResults | undefined,
  transfers: GuardedTransfer[],
  verdict: GuardVerdict,
  getSymbol: TokenSymbolLookup,
): RecipientAnalysisResults => {
  const isRecipient = (address: string) => transfers.some(({ recipient }) => sameAddress(recipient, address))
  const isFailureOnly = (groups: RecipientGroups) => Object.keys(groups).every((group) => group === StatusGroup.COMMON)
  const entries = Object.entries(analysis ?? {})
  // A failed analysis is filed under the Safe, which must not count as one more recipient
  const failures = entries.filter(([address, groups]) => !isRecipient(address) && isFailureOnly(groups))
  const failure: RecipientGroups = Object.assign({}, ...failures.map(([, groups]) => groups))

  const next = Object.fromEntries(entries.filter((entry) => !failures.includes(entry)))
  const transactionResult = toTransactionResult(verdict)
  for (const { recipient } of transfers) {
    const address = Object.keys(next).find((key) => sameAddress(key, recipient)) ?? checksumAddress(recipient)
    next[address] = withAllowlistResults(
      { ...failure, ...next[address] },
      { recipientResult: toAllowlistResult(recipient, transfers, verdict, getSymbol), transactionResult },
      isRecipientAllowed(recipient, verdict),
    )
  }
  return next
}
