import { OperationType } from '@safe-global/types-kit'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { ConfigurationChange } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/types'
import {
  mapConfigurationGroups,
  type ConfigurationGroup,
} from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/configurationGroups'
import {
  FALLBACK_TARGET_NAME,
  POLICY_LABELS,
  REJECT_RULE_DESCRIPTION,
  RULE_DELEGATE_CALL_LABEL,
  SAFE_SETTER_LABELS,
  SAFE_SETTER_RULE_DESCRIPTIONS,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  decodeErc20TransferPolicyData,
  ERC20_TRANSFER_SELECTOR,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { isFallbackAccess } from '@/features/policy-guard/public/services/fallbackAccess'
import { isRejectAccess } from '@/features/policy-guard/public/services/rejectAccess'
import {
  SAFE_SETTER_SELECTORS,
  SET_FALLBACK_HANDLER_SELECTOR,
  SET_GUARD_SELECTOR,
  SET_MODULE_GUARD_SELECTOR,
} from '@/features/policy-guard/public/services/guardExit'
import type { AllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { getRuleKind, type RuleKind } from './ruleKind'

export type TransferRecipientReview = { address: string; change: ConfigurationChange }

export type TransferReview = {
  /** The zero address for the native asset. */
  token: string
  /** The configuration of the token is unbound, which takes the token off the allowlist. */
  isRemoved: boolean
  recipients: TransferRecipientReview[]
  configurations: PolicyConfiguration[]
}

export type ConfigurationReview = { kind: RuleKind; change: ConfigurationChange; configuration: PolicyConfiguration }

export type PolicyReview = { transfers: TransferReview[] } & Record<ConfigurationGroup, ConfigurationReview[]>

type TransferChange = Pick<TransferReview, 'token' | 'isRemoved' | 'recipients'>

const CONFIGURATION_GROUPS: Partial<Record<RuleKind, ConfigurationGroup>> = {
  multiSend: 'signerActions',
  reject: 'signerActions',
  allowCall: 'signerActions',
}

const hasSelector = ({ selector }: PolicyConfiguration, expected: string): boolean =>
  selector.toLowerCase() === expected.toLowerCase()

/** A rule on one of the Safe's own setters, the calls a setup allows the signers to make while the guard is on. */
const isSafeSetterAccess = ({ target, selector, operation }: PolicyConfiguration, safeAddress: string): boolean =>
  operation === OperationType.Call &&
  sameAddress(target, safeAddress) &&
  SAFE_SETTER_SELECTORS.includes(selector.toLowerCase())

const SAFE_SETTER_TITLES: Record<string, string> = {
  [SET_GUARD_SELECTOR]: SAFE_SETTER_LABELS.setGuard,
  [SET_MODULE_GUARD_SELECTOR]: SAFE_SETTER_LABELS.setModuleGuard,
  [SET_FALLBACK_HANDLER_SELECTOR]: SAFE_SETTER_LABELS.setFallbackHandler,
}

const getConfigurationGroup = (
  kind: RuleKind,
  configuration: PolicyConfiguration,
  safeAddress: string,
): ConfigurationGroup => {
  if (isFallbackAccess(configuration)) {
    return 'otherConfigurations'
  }
  // A removal carries only the target and the selector: a deleted rule on a Safe setter sits where adding it would
  if (kind === 'removal' && isSafeSetterAccess(configuration, safeAddress)) {
    return 'signerActions'
  }
  return CONFIGURATION_GROUPS[kind] ?? 'otherConfigurations'
}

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
  // A transfer is a call: a delegate call runs the target's code as the Safe, so it is listed as a configuration.
  // The fallback's zero target means any address, not a transfer to the zero address.
  if (configuration.operation !== OperationType.Call || isFallbackAccess(configuration)) {
    return undefined
  }
  if (kind === 'erc20' || kind === 'erc20Revoke') {
    const recipients = erc20Recipients(configuration.data)
    return recipients.length > 0 ? { token: configuration.target, isRemoved: false, recipients } : undefined
  }
  if (kind === 'native') {
    return { token: ZERO_ADDRESS, isRemoved: false, recipients: [{ address: configuration.target, change: 'added' }] }
  }
  return kind === 'removal' ? toRemovedTransfer(configuration, safeAddress) : undefined
}

const toConfigurationReview = (
  detected: RuleKind,
  configuration: PolicyConfiguration,
  safeAddress: string,
): ConfigurationReview & { group: ConfigurationGroup } => {
  const change = detected === 'removal' ? 'removed' : 'added'
  const kind = change === 'removed' && isRejectAccess(configuration, safeAddress) ? 'reject' : detected
  return { group: getConfigurationGroup(kind, configuration, safeAddress), kind, change, configuration }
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
    otherConfigurations: [],
  }

  configurations.forEach((configuration) => {
    const kind = getRuleKind(chainId, configuration, safeAddress)
    const transfer = toTransferChange(kind, configuration, safeAddress)
    if (transfer) {
      addTransfer(review.transfers, transfer, configuration)
      return
    }
    const { group, ...entry } = toConfigurationReview(kind, configuration, safeAddress)
    review[group].push(entry)
  })

  return review
}

type TransferDisplay = {
  id: string
  /** The token's contract, shown beside its name; unset for the native asset and a token without a name. */
  address?: string
  symbol: string
  logoUri?: string
  change?: ConfigurationChange
  recipients: (TransferRecipientReview & { name?: string })[]
  configurations: PolicyConfiguration[]
}

export type ConfigurationDisplay = {
  id: string
  title: string
  description?: string
  change: ConfigurationChange
  configuration: PolicyConfiguration
}

type PolicyReviewDisplay = { transfers: TransferDisplay[] } & Record<ConfigurationGroup, ConfigurationDisplay[]>

/** The fields of a configuration as the guard stores them, which a configuration's contract data lists. */
export const CONFIGURATION_FIELDS = ['target', 'selector', 'operation', 'policy', 'data'] as const

export const configurationId = ({ target, selector, operation }: PolicyConfiguration): string =>
  `${target}-${selector}-${operation}`

const CONFIGURATION_DESCRIPTIONS: Partial<Record<RuleKind, string>> = {
  reject: REJECT_RULE_DESCRIPTION,
  removal: POLICY_LABELS.removal,
}

type GetAddressInfo = (address: string) => AllowlistAddressInfo

/**
 * A setup clears the setter rules an earlier allowlist may have left, and a removal allows them to let the guard off, so
 * these rules are named by the setter rather than by a bare selector.
 */
const getSafeSetterText = (
  { kind, change, configuration }: ConfigurationReview,
  safeAddress: string,
): Pick<ConfigurationDisplay, 'title' | 'description'> | undefined =>
  (kind === 'removal' || kind === 'allowCall') && isSafeSetterAccess(configuration, safeAddress)
    ? {
        title: SAFE_SETTER_TITLES[configuration.selector.toLowerCase()],
        description: SAFE_SETTER_RULE_DESCRIPTIONS[change],
      }
    : undefined

/** {@link toPolicyReview} in words: each token and address named, each configuration titled and described. */
export const toPolicyReviewDisplay = (
  chainId: string,
  safeAddress: string,
  configurations: PolicyConfiguration[],
  getAddressInfo: GetAddressInfo,
  nativeCurrency?: { symbol: string; logoUri?: string | null },
): PolicyReviewDisplay => {
  const review = toPolicyReview(chainId, safeAddress, configurations)

  const tokenInfo = (token: string): AllowlistAddressInfo => {
    const info = getAddressInfo(token)
    if (info.name || !sameAddress(token, ZERO_ADDRESS)) {
      return info
    }
    return { name: nativeCurrency?.symbol, logoUri: nativeCurrency?.logoUri }
  }

  const toTransferDisplay = ({ token, isRemoved, recipients, configurations }: TransferReview): TransferDisplay => {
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

  const toConfigurationDisplay = (
    { kind, change, configuration }: ConfigurationReview,
    index: number,
  ): ConfigurationDisplay => {
    const isFallback = isFallbackAccess(configuration)
    const target = isFallback
      ? FALLBACK_TARGET_NAME
      : (getAddressInfo(configuration.target).name ?? shortenAddress(configuration.target))
    // The fallback's empty selector stands for any function, so only its target is named
    const where = [
      target,
      isFallback ? undefined : configuration.selector,
      configuration.operation === OperationType.DelegateCall ? RULE_DELEGATE_CALL_LABEL : undefined,
    ]
      .filter(Boolean)
      .join(' · ')

    return {
      // A call can list the same target and selector twice, so the place in its group keeps the id unique
      id: `${configurationId(configuration)}-${index}`,
      ...(getSafeSetterText({ kind, change, configuration }, safeAddress) ?? {
        title: kind === 'removal' ? where : POLICY_LABELS[kind],
        description: CONFIGURATION_DESCRIPTIONS[kind] ?? where,
      }),
      change,
      configuration,
    }
  }

  return {
    transfers: review.transfers.map(toTransferDisplay),
    ...mapConfigurationGroups(review, toConfigurationDisplay),
  }
}
