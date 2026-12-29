import semverSatisfies from 'semver/functions/satisfies'
import {
  getAllowPolicyDeployment,
  getDenyPolicyDeployment,
  getERC20ApprovePolicyDeployment,
  getERC20TransferPolicyDeployment,
  getMultiSendPolicyDeployment,
  getNativeTransferPolicyDeployment,
} from '@safe-global/safe-modules-deployments'
import {
  findPolicyGuardOnChain,
  getPolicyGuardsOnChain,
} from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import {
  MIN_POLICY_GUARD_SAFE_VERSION,
  POLICY_GUARD_DELAY_SECONDS,
} from '@safe-global/utils/features/policy-guard/constants'

export type PolicyEngineContract =
  | 'SafePolicyGuard'
  | 'ERC20ApprovePolicy'
  | 'ERC20TransferPolicy'
  | 'NativeTransferPolicy'
  | 'AllowPolicy'
  | 'DenyPolicy'
  | 'MultiSendPolicy'

const POLICY_DEPLOYMENTS: Record<Exclude<PolicyEngineContract, 'SafePolicyGuard'>, typeof getAllowPolicyDeployment> = {
  ERC20ApprovePolicy: getERC20ApprovePolicyDeployment,
  ERC20TransferPolicy: getERC20TransferPolicyDeployment,
  NativeTransferPolicy: getNativeTransferPolicyDeployment,
  AllowPolicy: getAllowPolicyDeployment,
  DenyPolicy: getDenyPolicyDeployment,
  MultiSendPolicy: getMultiSendPolicyDeployment,
}

export const getPolicyGuardAddress = (chainId: string): string | undefined => {
  const guards = getPolicyGuardsOnChain(chainId).filter(({ delay }) => delay === POLICY_GUARD_DELAY_SECONDS)
  // Guards that share a delay differ in expiry, so the allowlist stays unavailable rather than installing either
  return guards.length === 1 ? guards[0].address : undefined
}

export const getPolicyEngineAddress = (chainId: string, contract: PolicyEngineContract): string | undefined =>
  contract === 'SafePolicyGuard'
    ? getPolicyGuardAddress(chainId)
    : POLICY_DEPLOYMENTS[contract]({ network: chainId, released: true })?.networkAddresses[chainId]

export const getPolicyGuardDelay = (chainId: string, address?: string | null): number | undefined =>
  findPolicyGuardOnChain(chainId, address)?.delay

export const hasPolicyGuardOnChain = (chainId: string): boolean => getPolicyGuardsOnChain(chainId).length > 0

export const isSafeVersionSupported = (version?: string | null): boolean =>
  !!version && semverSatisfies(version, `>=${MIN_POLICY_GUARD_SAFE_VERSION}`)
