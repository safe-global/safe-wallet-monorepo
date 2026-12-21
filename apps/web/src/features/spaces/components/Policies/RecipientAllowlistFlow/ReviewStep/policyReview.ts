import { OperationType } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { ConfigurationChange } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/types'
import {
  mapRuleGroups,
  type RuleGroup,
} from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/ruleGroups'
import {
  FALLBACK_TARGET_NAME,
  POLICY_LABELS,
  REJECT_RULE_DESCRIPTION,
  RULE_DELEGATE_CALL_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  decodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { isFallbackAccess } from '@/features/policy-guard/public/services/fallbackAccess'
import { isRejectAccess } from '@/features/policy-guard/public/services/rejectAccess'
import type { AllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { getRuleKind, type RuleKind } from './ruleKind'

export type TransferRecipientReview = { address: string; change: ConfigurationChange }

export type TransferReview = {
  /** The zero address for the native asset. */
  token: string
  /** The rule of the token is unbound, which takes the token off the allowlist. */
  isRemoved: boolean
  recipients: TransferRecipientReview[]
  configurations: PolicyConfiguration[]
}

export type RuleReview = { kind: RuleKind; change: ConfigurationChange; configuration: PolicyConfiguration }

export type PolicyReview = { transfers: TransferReview[] } & Record<RuleGroup, RuleReview[]>

type TransferChange = Pick<TransferReview, 'token' | 'isRemoved' | 'recipients'>

const RULE_GROUPS: Partial<Record<RuleKind, RuleGroup>> = {
  multiSend: 'signerActions',
  reject: 'signerActions',
  allowCall: 'signerActions',
  removal: 'housekeeping',
}

const hasSelector = ({ selector }: PolicyConfiguration, expected: string): boolean =>
  selector.toLowerCase() === expected.toLowerCase()

const erc20Recipients = (data: string): TransferRecipientReview[] => {
  const { recipients, revoked } = decodeErc20TransferPolicyData(data)
  return [
    ...recipients.map(({ account }) => ({ address: account, change: 'added' as const })),
    ...revoked.map((address) => ({ address, change: 'removed' as const })),
  ]
}

const toRemovedTransfer = (configuration: PolicyConfiguration, safeAddress: string): TransferChange | undefined => {
  if (hasSelector(configuration, ERC20_TRANSFER_SELECTOR)) {
    return { token: configuration.target, isRemoved: true, recipients: [] }
  }
  const isNativeRecipient =
    hasSelector(configuration, NATIVE_TRANSFER_SELECTOR) &&
    !isFallbackAccess(configuration) &&
    !isRejectAccess(configuration, safeAddress)
  return isNativeRecipient
    ? { token: ZERO_ADDRESS, isRemoved: false, recipients: [{ address: configuration.target, change: 'removed' }] }
    : undefined
}

const toTransferChange = (
  kind: RuleKind,
  configuration: PolicyConfiguration,
  safeAddress: string,
): TransferChange | undefined => {
  if (kind === 'erc20' || kind === 'erc20Revoke') {
    return { token: configuration.target, isRemoved: false, recipients: erc20Recipients(configuration.data) }
  }
  if (kind === 'native') {
    return { token: ZERO_ADDRESS, isRemoved: false, recipients: [{ address: configuration.target, change: 'added' }] }
  }
  return kind === 'removal' ? toRemovedTransfer(configuration, safeAddress) : undefined
}

const toRuleReview = (
  detected: RuleKind,
  configuration: PolicyConfiguration,
  safeAddress: string,
): RuleReview & { group: RuleGroup } => {
  const change = detected === 'removal' ? 'removed' : 'added'
  const kind = change === 'removed' && isRejectAccess(configuration, safeAddress) ? 'reject' : detected
  const group = isFallbackAccess(configuration) ? 'everythingElse' : (RULE_GROUPS[kind] ?? 'otherRules')
  return { group, kind, change, configuration }
}

const addTransfer = (transfers: TransferReview[], change: TransferChange, configuration: PolicyConfiguration): void => {
  const transfer = transfers.find(({ token }) => sameAddress(token, change.token))
  if (!transfer) {
    transfers.push({ ...change, configurations: [configuration] })
    return
  }
  transfer.isRemoved ||= change.isRemoved
  transfer.recipients.push(...change.recipients)
  transfer.configurations.push(configuration)
}

/**
 * The configurations of a guard call by what they mean for the Safe. A call carries only what it changes, so every
 * entry is either added or removed; what stays in force is not in it.
 */
export const toPolicyReview = (
  chainId: string,
  safeAddress: string,
  configurations: PolicyConfiguration[],
): PolicyReview => {
  const review: PolicyReview = {
    transfers: [],
    signerActions: [],
    everythingElse: [],
    otherRules: [],
    housekeeping: [],
  }

  configurations.forEach((configuration) => {
    const kind = getRuleKind(chainId, configuration, safeAddress)
    const transfer = toTransferChange(kind, configuration, safeAddress)
    if (transfer) {
      addTransfer(review.transfers, transfer, configuration)
      return
    }
    const { group, ...rule } = toRuleReview(kind, configuration, safeAddress)
    review[group].push(rule)
  })

  return review
}

type NamedTransfer = {
  id: string
  /** The token's contract, shown beside its name; unset for the native asset and a token without a name. */
  address?: string
  symbol: string
  logoUri?: string
  change?: ConfigurationChange
  recipients: (TransferRecipientReview & { name?: string })[]
  configurations: PolicyConfiguration[]
}

export type NamedRule = {
  id: string
  title: string
  description?: string
  change: ConfigurationChange
  configuration: PolicyConfiguration
}

type NamedPolicyReview = { transfers: NamedTransfer[] } & Record<RuleGroup, NamedRule[]>

/** The fields of a configuration as the guard stores them, which a rule's contract data lists. */
export const CONFIGURATION_FIELDS = ['target', 'selector', 'operation', 'policy', 'data'] as const

export const ruleId = ({ target, selector, operation }: PolicyConfiguration): string =>
  `${target}-${selector}-${operation}`

const RULE_DESCRIPTIONS: Partial<Record<RuleKind, string>> = {
  reject: REJECT_RULE_DESCRIPTION,
  removal: POLICY_LABELS.removal,
}

type GetAddressInfo = (address: string) => AllowlistAddressInfo

/** {@link toPolicyReview} in words: each token and address named, each rule titled and described. */
export const toNamedPolicyReview = (
  chainId: string,
  safeAddress: string,
  configurations: PolicyConfiguration[],
  getAddressInfo: GetAddressInfo,
  nativeCurrency?: { symbol: string; logoUri?: string | null },
): NamedPolicyReview => {
  const review = toPolicyReview(chainId, safeAddress, configurations)

  const tokenInfo = (token: string): AllowlistAddressInfo => {
    const info = getAddressInfo(token)
    if (info.name || !sameAddress(token, ZERO_ADDRESS)) {
      return info
    }
    return { name: nativeCurrency?.symbol, logoUri: nativeCurrency?.logoUri }
  }

  const toTransfer = ({ token, isRemoved, recipients, configurations }: TransferReview): NamedTransfer => {
    const { name, logoUri } = tokenInfo(token)
    return {
      id: token,
      address: name && !sameAddress(token, ZERO_ADDRESS) ? token : undefined,
      symbol: name ?? shortenAddress(token),
      logoUri: logoUri ?? undefined,
      change: isRemoved ? 'removed' : undefined,
      recipients: recipients.map((recipient) => ({
        ...recipient,
        name: getAddressInfo(recipient.address).name ?? undefined,
      })),
      configurations,
    }
  }

  const toRule = ({ kind, change, configuration }: RuleReview): NamedRule => {
    const target = isFallbackAccess(configuration)
      ? FALLBACK_TARGET_NAME
      : (getAddressInfo(configuration.target).name ?? shortenAddress(configuration.target))
    const where =
      configuration.operation === OperationType.DelegateCall ? `${target} · ${RULE_DELEGATE_CALL_LABEL}` : target

    return {
      id: ruleId(configuration),
      title: kind === 'removal' ? target : POLICY_LABELS[kind],
      description: RULE_DESCRIPTIONS[kind] ?? where,
      change,
      configuration,
    }
  }

  return { transfers: review.transfers.map(toTransfer), ...mapRuleGroups(review, toRule) }
}
