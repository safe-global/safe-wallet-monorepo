import { getAddress } from 'ethers'
import { getMultiSendCallOnlyDeployments } from '@safe-global/safe-deployments'
import { OperationType, type SafeVersion } from '@safe-global/types-kit'
import { getDeploymentAddresses, TRUSTED_DEPLOYMENT_VERSIONS } from '@safe-global/utils/services/contracts/deployments'
import { MULTISEND_SIGNATURE_HASH } from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { ALLOWLIST_UNAVAILABLE_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '../public/types'
import { AllowlistError } from '../public/services/AllowlistError'
import { FALLBACK_SELECTOR, isFallbackAccess } from '../public/services/fallbackAccess'
import { clearGuardExitConfigurations, requirePolicy } from '../public/services/allowlistConfigurations'
import { REJECT_SELECTOR } from '../public/services/rejectAccess'

const MULTI_SEND_POLICY_DATA = '0x'
const FIRST_SETUP_MULTI_SEND_VERSION: SafeVersion = '1.5.0'

type Access = Pick<PolicyConfiguration, 'target' | 'selector' | 'operation'>

const isSameAccess = (a: Access, b: Access): boolean =>
  sameAddress(a.target, b.target) &&
  a.selector.toLowerCase() === b.selector.toLowerCase() &&
  a.operation === b.operation

const getMultiSendCallOnlyAddresses = (chainId: string, versions: SafeVersion[]): string[] => [
  ...new Set(
    getDeploymentAddresses(getMultiSendCallOnlyDeployments, chainId, versions).map((address) => getAddress(address)),
  ),
]

/** Every official MultiSendCallOnly of the trusted Safe versions on the chain, canonical and eip155 alike. */
export const getOfficialMultiSendCallOnlyAddresses = (chainId: string): string[] =>
  getMultiSendCallOnlyAddresses(chainId, TRUSTED_DEPLOYMENT_VERSIONS)

/** The MultiSendCallOnly of Safe 1.5.0 on the chain, the only one a first setup sets a policy for, as the spec requires. */
export const getFirstSetupMultiSendCallOnlyAddresses = (chainId: string): string[] =>
  getMultiSendCallOnlyAddresses(chainId, [FIRST_SETUP_MULTI_SEND_VERSION])

const withGuardExitCleared = (safeAddress: string, configurations: PolicyConfiguration[]): PolicyConfiguration[] => {
  const cleared = clearGuardExitConfigurations(safeAddress)

  return [
    ...cleared,
    ...configurations.filter((configuration) => !cleared.some((access) => isSameAccess(configuration, access))),
  ]
}

const withMultiSendBindings = (chainId: string, configurations: PolicyConfiguration[]): PolicyConfiguration[] => {
  const policy = requirePolicy(chainId, 'MultiSendPolicy')
  const targets = getFirstSetupMultiSendCallOnlyAddresses(chainId)
  if (targets.length === 0) {
    throw new AllowlistError(ALLOWLIST_UNAVAILABLE_ERROR)
  }

  const policies = targets
    .map((target) => ({
      target,
      selector: MULTISEND_SIGNATURE_HASH,
      operation: OperationType.DelegateCall,
      policy,
      data: MULTI_SEND_POLICY_DATA,
    }))
    .filter((added) => !configurations.some((configuration) => isSameAccess(configuration, added)))

  return [...configurations, ...policies]
}

const withRejectAccess = (
  chainId: string,
  safeAddress: string,
  configurations: PolicyConfiguration[],
): PolicyConfiguration[] => {
  const access: PolicyConfiguration = {
    target: safeAddress,
    selector: REJECT_SELECTOR,
    operation: OperationType.Call,
    policy: requirePolicy(chainId, 'AllowPolicy'),
    data: '0x',
  }

  return [...configurations.filter((configuration) => !isSameAccess(configuration, access)), access]
}

const withFallback = (chainId: string, configurations: PolicyConfiguration[]): PolicyConfiguration[] => {
  const policy = requirePolicy(chainId, 'DenyPolicy')

  return [
    ...configurations.filter((configuration) => !isFallbackAccess(configuration)),
    ...[OperationType.Call, OperationType.DelegateCall].map((operation) => ({
      target: ZERO_ADDRESS,
      selector: FALLBACK_SELECTOR,
      operation,
      policy,
      data: '0x',
    })),
  ]
}

/** A first setup: the deletes of a removal's setter rules, the caller's entries, the MultiSend policy, the reject access, then the deny fallback. */
export const withFirstSetupDefaults = (
  chainId: string,
  safeAddress: string,
  configurations: PolicyConfiguration[],
): PolicyConfiguration[] =>
  withFallback(
    chainId,
    withRejectAccess(
      chainId,
      safeAddress,
      withMultiSendBindings(chainId, withGuardExitCleared(safeAddress, configurations)),
    ),
  )
