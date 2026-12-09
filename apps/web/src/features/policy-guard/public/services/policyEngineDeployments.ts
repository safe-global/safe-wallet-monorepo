import semverSatisfies from 'semver/functions/satisfies'
import {
  getAllowPolicyDeployment,
  getDenyPolicyDeployment,
  getERC20ApprovePolicyDeployment,
  getERC20TransferPolicyDeployment,
  getMultiSendPolicyDeployment,
  getNativeTransferPolicyDeployment,
  getSafePolicyGuardDeployments,
} from '@safe-global/safe-modules-deployments'
import { sameAddress } from '@safe-global/utils/utils/addresses'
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

type PolicyGuard = { address: string; delay: number }

// A network-only filter also matches entries the package has not marked as released yet
const getPolicyGuardsOnChain = (chainId: string): PolicyGuard[] =>
  getSafePolicyGuardDeployments({ network: chainId }).map(({ networkAddresses, constructorArgs }) => ({
    address: networkAddresses[chainId],
    delay: Number(constructorArgs?.delay),
  }))

const findPolicyGuardOnChain = (chainId: string, address?: string | null): PolicyGuard | undefined =>
  getPolicyGuardsOnChain(chainId).find((guard) => sameAddress(guard.address, address ?? undefined))

export const getPolicyGuardAddress = (chainId: string): string | undefined => {
  const guards = getPolicyGuardsOnChain(chainId).filter(({ delay }) => delay === POLICY_GUARD_DELAY_SECONDS)
  // Guards that share a delay differ in expiry, so the allowlist stays unavailable rather than installing either
  return guards.length === 1 ? guards[0].address : undefined
}

export const getPolicyEngineAddress = (chainId: string, contract: PolicyEngineContract): string | undefined =>
  contract === 'SafePolicyGuard'
    ? getPolicyGuardAddress(chainId)
    : POLICY_DEPLOYMENTS[contract]({ network: chainId })?.networkAddresses[chainId]

export const isPolicyGuard = (address?: string | null): boolean =>
  getSafePolicyGuardDeployments({}).some(({ networkAddresses }) =>
    Object.values(networkAddresses).some((guard) => sameAddress(guard, address ?? undefined)),
  )

export const isPolicyGuardOnChain = (chainId: string, address?: string | null): boolean =>
  !!findPolicyGuardOnChain(chainId, address)

export const getPolicyGuardDelay = (chainId: string, address?: string | null): number | undefined =>
  findPolicyGuardOnChain(chainId, address)?.delay

export const hasPolicyGuardOnChain = (chainId: string): boolean => getPolicyGuardsOnChain(chainId).length > 0

export const isSafeVersionSupported = (version?: string | null): boolean =>
  !!version && semverSatisfies(version, `>=${MIN_POLICY_GUARD_SAFE_VERSION}`)
