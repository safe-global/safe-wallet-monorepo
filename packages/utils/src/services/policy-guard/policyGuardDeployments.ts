import { getSafePolicyGuardDeployments } from '@safe-global/safe-modules-deployments'
import { sameAddress } from '@safe-global/utils/utils/addresses'

export type PolicyGuard = { address: string; delay: number }

export const getPolicyGuardsOnChain = (chainId: string): PolicyGuard[] =>
  getSafePolicyGuardDeployments({ network: chainId, released: true }).map(({ networkAddresses, constructorArgs }) => ({
    address: networkAddresses[chainId],
    delay: Number(constructorArgs?.delay),
  }))

export const findPolicyGuardOnChain = (chainId: string, address?: string | null): PolicyGuard | undefined =>
  getPolicyGuardsOnChain(chainId).find((guard) => sameAddress(guard.address, address ?? undefined))

export const isPolicyGuardOnChain = (chainId: string, address?: string | null): boolean =>
  !!findPolicyGuardOnChain(chainId, address)
