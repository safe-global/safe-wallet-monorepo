import semverSatisfies from 'semver/functions/satisfies'
import {
  getMultiSendCallOnlyDeployments,
  getSafeL2SingletonDeployments,
  getSafeSingletonDeployments,
} from '@safe-global/safe-deployments'
import type { DeploymentFilter, SingletonDeploymentV2 } from '@safe-global/safe-deployments'
import { sameAddress } from '@safe-global/utils/utils/addresses'

// Kept free of protocol-kit and viem at runtime, so that Transaction Builder can resolve the
// MultiSendCallOnly address of a Safe without loading them.

export type DeploymentType = 'canonical' | 'eip155' | 'zksync'

export type DeploymentGetter = (filter?: DeploymentFilter) => SingletonDeploymentV2 | undefined

export const toNetworkAddressList = (addresses: string | string[]) =>
  Array.isArray(addresses) ? addresses : [addresses]

/**
 * Returns an address for a deployment, preferring the requested deploymentType when
 * it is actually registered for the chainId, falling back to the chain's first
 * networkAddress, then to the deployment-type address for unregistered chains.
 *
 * This matters when a chain lists multiple addresses for the same contract (e.g.
 * Lens and zkSync Era list both the canonical and zksync MultiSendCallOnly) — the
 * caller's `deploymentType` disambiguates which one the caller's Safe master copy
 * aligns with. A canonical (EVM bytecode) Safe cannot delegatecall into an EraVM
 * aux contract and vice versa.
 */
export const getChainAgnosticAddress = (
  deployment: SingletonDeploymentV2 | undefined,
  chainId: string,
  deploymentType: DeploymentType = 'canonical',
): string | undefined => {
  if (!deployment) return undefined

  const deploymentTypeAddress = deployment.deployments?.[deploymentType]?.address
  const networkAddresses = toNetworkAddressList(deployment.networkAddresses?.[chainId] ?? [])

  // 1. Prefer the requested deployment-type address if it's registered for this chain.
  if (
    deploymentTypeAddress &&
    networkAddresses.some((networkAddress) => sameAddress(networkAddress, deploymentTypeAddress))
  ) {
    return deploymentTypeAddress
  }

  // 2. Prefer the chain-agnostic deployment-type address. Covers unregistered chains
  //    and, crucially, chains whose networkAddresses list the OTHER flavour only —
  //    falling back to networkAddresses[0] there would return the wrong flavour and
  //    cause EVM↔EraVM delegatecall mismatches (see Lens / zkSync canonical handling).
  if (deploymentTypeAddress) {
    if (networkAddresses.length > 0) {
      console.warn(
        `[getChainAgnosticAddress] chain ${chainId} does not register the ${deploymentType} address; ` +
          `falling back to the chain-agnostic deployment address`,
      )
    }
    return deploymentTypeAddress
  }

  // 3. Last resort: chain has entries but no deployment-type address at all.
  return networkAddresses[0]
}

const CHAIN_AGNOSTIC_VERSIONS = '>=1.4.1'

export const isChainAgnosticVersion = (version: string | null | undefined): boolean => {
  if (!version) return false
  const [cleanVersion] = version.split('+')
  return semverSatisfies(cleanVersion, CHAIN_AGNOSTIC_VERSIONS)
}

/**
 * zkSync Era uses different bytecode formats:
 * - EVM bytecode (canonical deployments) - standard Solidity compiled
 * - EraVM bytecode (zkSync-specific deployments) - zksolc compiled
 *
 * EVM contracts cannot delegatecall to EraVM contracts, so Safes using canonical
 * mastercopies must use canonical auxiliary contracts (MultiSend, SignMessageLib, etc.)
 */

/**
 * A chain is EraVM-backed if safe-deployments registers the `zksync` deployment
 * address for that chain in networkAddresses[chainId] for the given singleton
 * version. This generalizes the prior hard-coded zkSync Era mainnet check so that
 * any zk-stack chain (Lens, zkSync Sepolia, etc.) is handled uniformly.
 */
export const isEraVmChain = (chainId: string, version: string | null | undefined): boolean => {
  // Safe versions in this codebase can include metadata like `1.3.0+L2`; strip before
  // calling safe-deployments getters which match the bare version only.
  const [safeVersion] = (version ?? '1.3.0').split('+')
  const l2 = getSafeL2SingletonDeployments({ version: safeVersion })
  const l1 = getSafeSingletonDeployments({ version: safeVersion })

  return [l2, l1].some((deployment) => {
    if (!deployment) return false
    const zksyncAddress = deployment.deployments?.zksync?.address
    if (!zksyncAddress) return false
    const networkAddresses = toNetworkAddressList(deployment.networkAddresses?.[chainId] ?? [])
    return networkAddresses.some((networkAddress) => sameAddress(networkAddress, zksyncAddress))
  })
}

/**
 * Checks if an implementation address is a canonical (EVM bytecode) Safe deployment
 * on an EraVM-backed chain. EVM contracts cannot delegatecall into EraVM contracts,
 * so Safes whose master copy is canonical need canonical aux contracts too —
 * regardless of whether CGW flags the chain with `zk: true`.
 */
export const isCanonicalDeployment = (
  implementationAddress: string,
  chainId: string,
  version: string | null | undefined,
): boolean => {
  if (!implementationAddress) return false
  if (!isEraVmChain(chainId, version)) return false

  const [safeVersion] = (version ?? '1.3.0').split('+')

  const deployments: (SingletonDeploymentV2 | undefined)[] = [
    getSafeL2SingletonDeployments({ version: safeVersion }),
    getSafeSingletonDeployments({ version: safeVersion }),
  ]

  return deployments.some((deployment) => {
    const canonicalAddress = deployment?.deployments?.canonical?.address
    return canonicalAddress ? sameAddress(implementationAddress, canonicalAddress) : false
  })
}

/**
 * Gets the canonical MultiSendCallOnly address for a given version.
 * Used when a Safe on zkSync uses a canonical (EVM bytecode) mastercopy.
 */
export const getCanonicalMultiSendCallOnlyAddress = (version: string | null | undefined): string | undefined => {
  const [safeVersion] = (version ?? '1.3.0').split('+')
  const deployment = getMultiSendCallOnlyDeployments({ version: safeVersion })
  return deployment?.deployments.canonical?.address
}

export type MasterCopyFlavour = {
  deploymentType: DeploymentType
  isL1: boolean
}

/**
 * Detects the deployment type AND L1/L2 flavour of a Safe master copy by matching
 * its address against the canonical / zksync / eip155 singleton deployments for
 * the given version across BOTH L1 and L2 singleton tables.
 *
 * Returning `isL1` matters because a Safe on an L2 chain can still run an L1
 * singleton master copy (e.g. zkSync Era Safes using the L1 canonical 1.4.1
 * master copy). In that case the caller must resolve aux contracts against the
 * L1 singleton table, not the L2 one, to avoid mixing incompatible singletons.
 *
 * Falls back to `defaults` when the implementation cannot be matched — callers
 * should pass chain-level guesses (e.g. `!chain.l2`, `chain.zk`) as defaults.
 *
 * CAVEAT — custom / unrecognised master copies: when the implementation doesn't
 * match any entry in safe-deployments the defaults are used, which re-introduces
 * the chain-flag assumption this function is meant to avoid. A Safe on a zk-stack
 * chain that isn't flagged `zk: true` on CGW (e.g. Lens) running a custom
 * EraVM-bytecode master copy would incorrectly be treated as canonical. A proper
 * fix would require bytecode inspection (already done in the `!isValidMasterCopy`
 * branch of initSafeSDK) but that adds an RPC round-trip to the happy path.
 */
export const getDeploymentTypeForMasterCopy = (
  implementation: string | undefined,
  version: string,
  defaults: MasterCopyFlavour = { deploymentType: 'canonical', isL1: false },
): MasterCopyFlavour => {
  if (!implementation) return defaults
  const [cleanVersion] = version.split('+')

  const tables: Array<{ getter: DeploymentGetter; isL1: boolean }> = [
    { getter: getSafeL2SingletonDeployments, isL1: false },
    { getter: getSafeSingletonDeployments, isL1: true },
  ]

  for (const { getter, isL1 } of tables) {
    const deployment = getter({ version: cleanVersion })
    if (!deployment?.deployments) continue
    const { canonical, zksync, eip155 } = deployment.deployments
    if (zksync?.address && sameAddress(implementation, zksync.address)) {
      return { deploymentType: 'zksync', isL1 }
    }
    if (eip155?.address && sameAddress(implementation, eip155.address)) {
      return { deploymentType: 'eip155', isL1 }
    }
    if (canonical?.address && sameAddress(implementation, canonical.address)) {
      return { deploymentType: 'canonical', isL1 }
    }
  }

  return defaults
}

/**
 * Checks whether an implementation address is an official Safe singleton for the
 * given version. Matches against BOTH the L1 and L2 singleton tables and ALL
 * deployment variants (canonical, eip155, zksync). Official singletons live at
 * deterministic addresses, so this is chain-agnostic and needs no RPC.
 */
export const isOfficialMasterCopy = (implementation: string | undefined, version: string): boolean => {
  if (!implementation) {
    return false
  }

  const [clean] = version.split('+')
  const singletonTables = [
    getSafeSingletonDeployments({ version: clean }),
    getSafeL2SingletonDeployments({ version: clean }),
  ]

  return singletonTables.some((deployment) => {
    if (!deployment) {
      return false
    }
    return Object.values(deployment.deployments).some((variant) => sameAddress(variant?.address, implementation))
  })
}

/** protocol-kit pairs every Safe below 1.4.1 (1.0.0 up to 1.3.0) with MultiSendCallOnly 1.3.0. */
const LEGACY_MULTI_SEND_CALL_ONLY_VERSION = '1.3.0'

const resolveChainAgnosticMultiSendCallOnly = (
  chainId: string,
  version: string,
  implementation: string,
  isZkChain: boolean,
): string | undefined => {
  const [cleanVersion] = version.split('+')
  const { deploymentType } = getDeploymentTypeForMasterCopy(implementation, cleanVersion, {
    deploymentType: isZkChain ? 'zksync' : 'canonical',
    isL1: false,
  })
  return getChainAgnosticAddress(getMultiSendCallOnlyDeployments({ version: cleanVersion }), chainId, deploymentType)
}

const resolveLegacyMultiSendCallOnly = (
  chainId: string,
  version: string,
  implementation: string,
): string | undefined => {
  if (isCanonicalDeployment(implementation, chainId, version)) {
    return getCanonicalMultiSendCallOnlyAddress(version)
  }

  if (isEraVmChain(chainId, version) && !isOfficialMasterCopy(implementation, version)) {
    return undefined
  }

  const deployment = getMultiSendCallOnlyDeployments({
    version: LEGACY_MULTI_SEND_CALL_ONLY_VERSION,
    network: chainId,
    released: true,
  })
  return toNetworkAddressList(deployment?.networkAddresses[chainId] ?? [])[0]
}

export type MultiSendCallOnlyTarget = {
  chainId: string
  version: string | null | undefined
  implementation: string
  isZkChain?: boolean
}

/**
 * Returns the MultiSendCallOnly address that Safe Wallet batches through for a Safe. Transaction
 * Builder simulates a batch with the same address, so both build the same Safe transaction.
 *
 * - Safe >= 1.4.1: the address of the master copy's deployment type, on any chain. `isZkChain`
 *   decides the type only when the master copy is unknown.
 * - Safe < 1.4.1 with a canonical master copy on an EraVM chain: the canonical address.
 * - Safe < 1.4.1 with an unknown master copy on an EraVM chain: undefined. The master copy can
 *   only delegatecall a MultiSendCallOnly of its own bytecode type (EVM or EraVM), which is
 *   not known here.
 * - Other Safe < 1.4.1: the first address that safe-deployments lists for the chain, which is the
 *   one protocol-kit selects by default.
 *
 * @returns the address, or undefined when the version is unknown, the chain is not listed, or the
 *   bytecode type of the master copy is not known
 */
export const resolveMultiSendCallOnlyAddress = ({
  chainId,
  version,
  implementation,
  isZkChain = false,
}: MultiSendCallOnlyTarget): string | undefined => {
  if (!version) return undefined

  return isChainAgnosticVersion(version)
    ? resolveChainAgnosticMultiSendCallOnly(chainId, version, implementation, isZkChain)
    : resolveLegacyMultiSendCallOnly(chainId, version, implementation)
}
