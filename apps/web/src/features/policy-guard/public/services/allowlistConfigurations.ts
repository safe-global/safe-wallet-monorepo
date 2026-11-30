import { AbiCoder, getAddress } from 'ethers'
import { OperationType } from '@safe-global/types-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ERC20_INTERFACE } from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'
import { NATIVE_TRANSFER_SELECTOR } from '@safe-global/utils/features/policy-guard/constants'
import type { AllowlistRule } from '@/features/spaces/public/types'
import type { AllowlistRecipient } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  ALLOWLIST_UNAVAILABLE_ERROR,
  EMPTY_ALLOWLIST_ERROR,
  TOO_MANY_CONFIGURATIONS_ERROR,
  ZERO_ADDRESS_RECIPIENT_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '../types'
import { SET_FALLBACK_HANDLER_SELECTOR, SET_GUARD_SELECTOR, SET_MODULE_GUARD_SELECTOR } from './guardExit'
import { getAllowlistPairKeys, pairKey } from './allowlistPairs'
import { getPolicyEngineAddress, type PolicyEngineContract } from './policyEngineDeployments'

export { getAllowlistPairKeys }

export const MAX_POLICY_CONFIGURATIONS = 100

export const ERC20_TRANSFER_SELECTOR = ERC20_INTERFACE.getFunction('transfer').selector
const RECIPIENTS_TYPE = ['tuple(address recipient, uint8 permission)[]']
const PERMISSION_NONE = 0
const PERMISSION_ALWAYS = 2
const PERMISSIONS: Record<number, AllowlistRecipient['permission']> = { 1: 'ONCE', [PERMISSION_ALWAYS]: 'ALWAYS' }

export const encodeErc20TransferPolicyData = (recipients: string[], permission = PERMISSION_ALWAYS): string =>
  AbiCoder.defaultAbiCoder().encode(RECIPIENTS_TYPE, [recipients.map((recipient) => [recipient, permission])])

export const requirePolicy = (chainId: string, contract: PolicyEngineContract): string => {
  const policy = getPolicyEngineAddress(chainId, contract)
  if (!policy) throw new Error(ALLOWLIST_UNAVAILABLE_ERROR)
  return policy
}

export type Erc20TransferRecipients = { recipients: AllowlistRecipient[]; revoked: string[] }

/** The recipients a token rule allows and the ones it revokes; none for data that is not a recipient list. */
export const decodeErc20TransferPolicyData = (data: string): Erc20TransferRecipients => {
  let entries: Array<[string, bigint]>
  try {
    entries = AbiCoder.defaultAbiCoder().decode(RECIPIENTS_TYPE, data)[0]
  } catch {
    return { recipients: [], revoked: [] }
  }

  return {
    recipients: entries
      .filter(([, permission]) => Number(permission) !== PERMISSION_NONE)
      .map(([account, permission]) => ({ account, permission: PERMISSIONS[Number(permission)] ?? 'ALWAYS' })),
    revoked: entries.filter(([, permission]) => Number(permission) === PERMISSION_NONE).map(([account]) => account),
  }
}

const unbind = (target: string, selector: string): PolicyConfiguration => ({
  target,
  selector,
  operation: OperationType.Call,
  policy: ZERO_ADDRESS,
  data: '0x',
})

const guardExitConfigurations = (safeAddress: string, allowPolicy: string): PolicyConfiguration[] => [
  { target: safeAddress, selector: SET_GUARD_SELECTOR, operation: OperationType.Call, policy: allowPolicy, data: '0x' },
  {
    target: safeAddress,
    selector: SET_MODULE_GUARD_SELECTOR,
    operation: OperationType.Call,
    policy: allowPolicy,
    data: '0x',
  },
  {
    target: safeAddress,
    selector: SET_FALLBACK_HANDLER_SELECTOR,
    operation: OperationType.Call,
    policy: allowPolicy,
    data: '0x',
  },
]

/** Unbinds what a removal leaves behind, so a new allowlist can't be taken off without waiting out the delay. */
export const clearGuardExitConfigurations = (safeAddress: string): PolicyConfiguration[] =>
  guardExitConfigurations(safeAddress, ZERO_ADDRESS)

/**
 * The first root of a removal: deletes every rule of the allowlist and allows the Safe's guard and fallback handler
 * setters, which the first setup's MultiSend bindings let through in one batch. ERC-20 recipients are revoked before
 * their rule is unbound, since the policy keeps them and a later rule on the token would let them through again.
 * The reject rule stays, so the signers can still reject while the guard blocks the rest.
 */
export const buildAllowlistRemovalConfigurations = ({
  chainId,
  safeAddress,
  rules,
}: {
  chainId: string
  safeAddress: string
  rules: AllowlistRule[]
}): PolicyConfiguration[] => {
  const removals = rules.flatMap(({ tokenAddress, recipients }): PolicyConfiguration[] =>
    sameAddress(tokenAddress, ZERO_ADDRESS)
      ? recipients.map((recipient) => unbind(recipient, NATIVE_TRANSFER_SELECTOR))
      : [
          {
            target: tokenAddress,
            selector: ERC20_TRANSFER_SELECTOR,
            operation: OperationType.Call,
            policy: requirePolicy(chainId, 'ERC20TransferPolicy'),
            data: encodeErc20TransferPolicyData(recipients, PERMISSION_NONE),
          },
          unbind(tokenAddress, ERC20_TRANSFER_SELECTOR),
        ],
  )
  const configurations = [...removals, ...guardExitConfigurations(safeAddress, requirePolicy(chainId, 'AllowPolicy'))]

  if (configurations.length > MAX_POLICY_CONFIGURATIONS) throw new Error(TOO_MANY_CONFIGURATIONS_ERROR)

  return configurations
}

export const buildAllowlistConfigurations = (chainId: string, rules: AllowlistRule[]): PolicyConfiguration[] => {
  if (rules.length === 0 || rules.some(({ recipients }) => recipients.length === 0)) {
    throw new Error(EMPTY_ALLOWLIST_ERROR)
  }
  // A zero-address target with the native selector is the guard's catch-all access, not a recipient
  if (rules.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, ZERO_ADDRESS)))) {
    throw new Error(ZERO_ADDRESS_RECIPIENT_ERROR)
  }

  const configurations = rules.flatMap(({ tokenAddress, recipients }): PolicyConfiguration[] => {
    if (sameAddress(tokenAddress, ZERO_ADDRESS)) {
      const policy = requirePolicy(chainId, 'NativeTransferPolicy')

      return recipients.map((recipient) => ({
        target: recipient,
        selector: NATIVE_TRANSFER_SELECTOR,
        operation: OperationType.Call,
        policy,
        data: '0x',
      }))
    }

    return [
      {
        target: tokenAddress,
        selector: ERC20_TRANSFER_SELECTOR,
        operation: OperationType.Call,
        policy: requirePolicy(chainId, 'ERC20TransferPolicy'),
        data: encodeErc20TransferPolicyData(recipients),
      },
    ]
  })

  if (configurations.length > MAX_POLICY_CONFIGURATIONS) throw new Error(TOO_MANY_CONFIGURATIONS_ERROR)

  return configurations
}

const erc20TransferConfiguration = (
  chainId: string,
  token: string,
  recipients: string[],
  permission: number,
): PolicyConfiguration => ({
  target: getAddress(token),
  selector: ERC20_TRANSFER_SELECTOR,
  operation: OperationType.Call,
  policy: requirePolicy(chainId, 'ERC20TransferPolicy'),
  data: encodeErc20TransferPolicyData(
    recipients.map((recipient) => getAddress(recipient)),
    permission,
  ),
})

const uniqueRecipients = (rules: AllowlistRule[], tokenAddress: string): string[] => {
  const recipients = new Map<string, string>()
  for (const rule of rules) {
    if (!sameAddress(rule.tokenAddress, tokenAddress)) continue
    for (const recipient of rule.recipients) recipients.set(recipient.toLowerCase(), recipient)
  }
  return [...recipients.values()]
}

/** Builds only the configurations that turn the baseline's token-recipient pairs into the desired ones. */
export const buildAllowlistChangeConfigurations = (
  chainId: string,
  baseline: AllowlistRule[],
  desired: AllowlistRule[],
): PolicyConfiguration[] => {
  if (desired.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, ZERO_ADDRESS)))) {
    throw new Error(ZERO_ADDRESS_RECIPIENT_ERROR)
  }

  const baselineKeys = getAllowlistPairKeys(baseline)
  const desiredKeys = getAllowlistPairKeys(desired)
  const isNative = (tokenAddress: string) => sameAddress(tokenAddress, ZERO_ADDRESS)
  const tokens = (rules: AllowlistRule[]) => [
    ...new Map(rules.map(({ tokenAddress }) => [tokenAddress.toLowerCase(), tokenAddress])).values(),
  ]
  const desiredTokens = tokens(desired).filter((token) => uniqueRecipients(desired, token).length > 0)
  const desiredTokenKeys = new Set(desiredTokens.map((token) => token.toLowerCase()))

  const erc20Changes = desiredTokens
    .filter((token) => !isNative(token))
    .flatMap((token): PolicyConfiguration[] => {
      const added = uniqueRecipients(desired, token).filter((recipient) => !baselineKeys.has(pairKey(token, recipient)))
      const revoked = uniqueRecipients(baseline, token).filter(
        (recipient) => !desiredKeys.has(pairKey(token, recipient)),
      )
      return [
        ...(added.length > 0 ? [erc20TransferConfiguration(chainId, token, added, PERMISSION_ALWAYS)] : []),
        ...(revoked.length > 0 ? [erc20TransferConfiguration(chainId, token, revoked, PERMISSION_NONE)] : []),
      ]
    })

  const removedTokens = tokens(baseline).filter(
    (token) => !isNative(token) && !desiredTokenKeys.has(token.toLowerCase()),
  )
  const tokenRemovals = removedTokens.flatMap((token): PolicyConfiguration[] => {
    const recipients = uniqueRecipients(baseline, token)
    return recipients.length === 0
      ? []
      : [
          erc20TransferConfiguration(chainId, token, recipients, PERMISSION_NONE),
          unbind(getAddress(token), ERC20_TRANSFER_SELECTOR),
        ]
  })

  const nativeAdds = uniqueRecipients(desired, ZERO_ADDRESS)
    .filter((recipient) => !baselineKeys.has(pairKey(ZERO_ADDRESS, recipient)))
    .map((recipient): PolicyConfiguration => ({
      target: getAddress(recipient),
      selector: NATIVE_TRANSFER_SELECTOR,
      operation: OperationType.Call,
      policy: requirePolicy(chainId, 'NativeTransferPolicy'),
      data: '0x',
    }))
  const nativeRemovals = uniqueRecipients(baseline, ZERO_ADDRESS)
    .filter((recipient) => !desiredKeys.has(pairKey(ZERO_ADDRESS, recipient)))
    .map((recipient) => unbind(getAddress(recipient), NATIVE_TRANSFER_SELECTOR))

  const configurations = [...erc20Changes, ...tokenRemovals, ...nativeAdds, ...nativeRemovals]

  if (configurations.length > MAX_POLICY_CONFIGURATIONS) throw new Error(TOO_MANY_CONFIGURATIONS_ERROR)

  return configurations
}
