import semverSatisfies from 'semver/functions/satisfies'
import {
  getMultiSendCallOnlyDeployments,
  getSafeL2SingletonDeployments,
  getSafeSingletonDeployments,
} from '@safe-global/safe-deployments'
import type { DeploymentFilter, SingletonDeploymentV2 } from '@safe-global/safe-deployments'
import type { SafeVersion } from '@safe-global/types-kit'
import type { SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { sameAddress } from '@safe-global/utils/utils/addresses'

// Keep this module free of protocol-kit runtime imports: Transaction Builder bundles it.

export const toNetworkAddressList = (addresses: string | string[]) =>
  Array.isArray(addresses) ? addresses : [addresses]

export type DeploymentType = 'canonical' | 'eip155' | 'zksync'

/**
 * Returns the deployment's address of the requested deploymentType whenever it has one,
 * even when the chain does not list it (then with a console warning). Returns the
 * chain's first networkAddress only when the deployment has no address of that type.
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
  if (!deployment) {
    return undefined
  }

  const deploymentTypeAddress = deployment.deployments?.[deploymentType]?.address
  const networkAddresses = toNetworkAddressList(deployment.networkAddresses?.[chainId] ?? [])

  // Last resort: the deployment has no address of the requested type at all.
  if (!deploymentTypeAddress) {
    return networkAddresses[0]
  }

  // Never fall back to networkAddresses[0] when the chain lists only the OTHER flavour:
  // that would cause EVM↔EraVM delegatecall mismatches (see Lens / zkSync canonical handling).
  warnIfNotRegistered({ chainId, deploymentType, deploymentTypeAddress, networkAddresses })
  return deploymentTypeAddress
}

const warnIfNotRegistered = ({
  chainId,
  deploymentType,
  deploymentTypeAddress,
  networkAddresses,
}: {
  chainId: string
  deploymentType: DeploymentType
  deploymentTypeAddress: string
  networkAddresses: string[]
}): void => {
  const isRegistered = networkAddresses.some((networkAddress) => sameAddress(networkAddress, deploymentTypeAddress))
  if (networkAddresses.length > 0 && !isRegistered) {
    console.warn(
      `[getChainAgnosticAddress] chain ${chainId} does not register the ${deploymentType} address; ` +
        `falling back to the chain-agnostic deployment address`,
    )
  }
}

/**
 * Checks if any of the deployments returned by the `getDeployments` function for the given `network` and `versions` contain a deployment for the `contractAddress`
 *
 * @param getDeployments function to get the contract deployments
 * @param contractAddress address that should be included in the deployments
 * @param network chainId that is getting checked
 * @param versions supported Safe versions
 * @returns true if a matching deployment was found
 */
export const hasMatchingDeployment = (
  getDeployments: (filter?: DeploymentFilter) => SingletonDeploymentV2 | undefined,
  contractAddress: string,
  network: string,
  versions: SafeVersion[],
): boolean =>
  getDeploymentAddresses(getDeployments, network, versions).some((deployedAddress) =>
    sameAddress(deployedAddress, contractAddress),
  )

/** Every address the deployments returned by `getDeployments` list on `network` for the given `versions`. */
export const getDeploymentAddresses = (
  getDeployments: (filter?: DeploymentFilter) => SingletonDeploymentV2 | undefined,
  network: string,
  versions: SafeVersion[],
): string[] =>
  versions.flatMap((version) =>
    toNetworkAddressList(getDeployments({ version, network })?.networkAddresses[network] ?? []),
  )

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
export const isEraVmChain = (chainId: string, version: SafeState['version']): boolean => {
  // Safe versions in this codebase can include metadata like `1.3.0+L2`; strip before
  // calling safe-deployments getters which match the bare version only.
  const [safeVersion] = (version ?? '1.3.0').split('+')
  const l2 = getSafeL2SingletonDeployments({ version: safeVersion })
  const l1 = getSafeSingletonDeployments({ version: safeVersion })

  return [l2, l1].some((deployment) => {
    if (!deployment) {
      return false
    }
    const zksyncAddress = deployment.deployments?.zksync?.address
    if (!zksyncAddress) {
      return false
    }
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
  version: SafeState['version'],
): boolean => {
  if (!implementationAddress) {
    return false
  }
  if (!isEraVmChain(chainId, version)) {
    return false
  }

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
export const getCanonicalMultiSendCallOnlyAddress = (version: SafeState['version']): string | undefined => {
  const [safeVersion] = (version ?? '1.3.0').split('+')
  const deployment = getMultiSendCallOnlyDeployments({ version: safeVersion })
  return deployment?.deployments.canonical?.address
}

export type DeploymentGetter = (filter?: DeploymentFilter) => SingletonDeploymentV2 | undefined

const CHAIN_AGNOSTIC_VERSIONS = '>=1.4.1'

export const isChainAgnosticVersion = (version: string | null | undefined): boolean => {
  if (!version) {
    return false
  }
  const [cleanVersion] = version.split('+')
  return semverSatisfies(cleanVersion, CHAIN_AGNOSTIC_VERSIONS)
}

export type MasterCopyFlavour = {
  deploymentType: DeploymentType
  isL1: boolean
}

const SINGLETON_TABLES: Array<{ getter: DeploymentGetter; isL1: boolean }> = [
  { getter: getSafeL2SingletonDeployments, isL1: false },
  { getter: getSafeSingletonDeployments, isL1: true },
]

const VARIANT_MATCH_ORDER: DeploymentType[] = ['zksync', 'eip155', 'canonical']

export const findMasterCopyFlavour = (
  implementation: string | undefined,
  version: string,
): MasterCopyFlavour | undefined => {
  if (!implementation) {
    return undefined
  }
  const [cleanVersion] = version.split('+')

  for (const { getter, isL1 } of SINGLETON_TABLES) {
    const variants = getter({ version: cleanVersion })?.deployments
    const deploymentType = VARIANT_MATCH_ORDER.find((type) => sameAddress(variants?.[type]?.address, implementation))
    if (deploymentType) {
      return { deploymentType, isL1 }
    }
  }

  return undefined
}

/** protocol-kit pairs every Safe below 1.4.1 with MultiSendCallOnly 1.3.0. */
const LEGACY_MULTI_SEND_CALL_ONLY_VERSION: SafeVersion = '1.3.0'

/**
 * The MultiSendCallOnly that Safe Wallet's SDK uses as the DELEGATECALL target of a batch
 * from a deployed Safe, so that every app proposing or simulating a batch encodes the same
 * Safe transaction. Undefined when safe-deployments does not know the master copy, or does
 * not list it for the chain below 1.4.1.
 */
export const resolveMultiSendCallOnlyAddress = ({
  chainId,
  safeVersion,
  implementation,
}: {
  chainId: string
  safeVersion: string
  implementation: string
}): string | undefined => {
  const [version] = safeVersion.split('+')
  const flavour = findMasterCopyFlavour(implementation, version)
  if (!flavour) {
    return undefined
  }

  if (isChainAgnosticVersion(version)) {
    return getChainAgnosticAddress(getMultiSendCallOnlyDeployments({ version }), chainId, flavour.deploymentType)
  }

  const isListedOnChain = [getSafeSingletonDeployments, getSafeL2SingletonDeployments].some((getDeployments) =>
    hasMatchingDeployment(getDeployments, implementation, chainId, [version as SafeVersion]),
  )
  if (!isListedOnChain) {
    return undefined
  }

  const canonicalAddress = isCanonicalDeployment(implementation, chainId, version)
    ? getCanonicalMultiSendCallOnlyAddress(version)
    : undefined

  return (
    canonicalAddress ??
    getDeploymentAddresses(getMultiSendCallOnlyDeployments, chainId, [LEGACY_MULTI_SEND_CALL_ONLY_VERSION])[0]
  )
}
