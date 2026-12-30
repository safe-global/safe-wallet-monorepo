import semverSatisfies from 'semver/functions/satisfies'
import {
  getSafeSingletonDeployment,
  getSafeSingletonDeployments,
  getSafeL2SingletonDeployment,
  getSafeL2SingletonDeployments,
  getMultiSendCallOnlyDeployment,
  getMultiSendCallOnlyDeployments,
  getMultiSendDeployment,
  getMultiSendDeployments,
  getFallbackHandlerDeployment,
  getCompatibilityFallbackHandlerDeployments,
  getExtensibleFallbackHandlerDeployments,
  getTokenCallbackHandlerDeployments,
  getProxyFactoryDeployment,
  getProxyFactoryDeployments,
  getSignMessageLibDeployment,
  getSignMessageLibDeployments,
  getCreateCallDeployment,
  getCreateCallDeployments,
  getSafeToL2SetupDeployment,
  getSimulateTxAccessorDeployments,
} from '@safe-global/safe-deployments'
import type { SingletonDeployment, DeploymentFilter, SingletonDeploymentV2 } from '@safe-global/safe-deployments'
import type { ContractNetworkConfig } from '@safe-global/protocol-kit'
import { _SAFE_L2_DEPLOYMENTS } from '@safe-global/safe-deployments/dist/deployments'
import type { SingletonDeploymentJSON } from '@safe-global/safe-deployments/dist/types'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { type SafeVersion } from '@safe-global/types-kit'
import { getLatestSafeVersion } from '@safe-global/utils/utils/chains'
import type { SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import {
  findMasterCopyFlavour,
  getChainAgnosticAddress,
  hasMatchingDeployment,
  toNetworkAddressList,
  type DeploymentGetter,
  type DeploymentType,
  type MasterCopyFlavour,
} from '@safe-global/utils/services/contracts/deploymentLookups'

export {
  getCanonicalMultiSendCallOnlyAddress,
  getChainAgnosticAddress,
  getDeploymentAddresses,
  hasMatchingDeployment,
  isCanonicalDeployment,
  isChainAgnosticVersion,
  isEraVmChain,
  type DeploymentType,
  type MasterCopyFlavour,
} from '@safe-global/utils/services/contracts/deploymentLookups'

type DeploymentRecord = Record<string, { address: string; codeHash: string }>

const SAFE_L2_CODE_HASHES = new Set<string>(
  (_SAFE_L2_DEPLOYMENTS as SingletonDeploymentJSON[]).flatMap((deployment) =>
    Object.values(deployment.deployments as DeploymentRecord).map(({ codeHash }) => codeHash.toLowerCase()),
  ),
)

export const isL2MasterCopyCodeHash = (codeHash: string | undefined): boolean => {
  if (!codeHash) {
    return false
  }

  return SAFE_L2_CODE_HASHES.has(codeHash.toLowerCase())
}

export const getL2MasterCopyVersionByCodeHash = (codeHash: string | undefined): string | undefined => {
  if (!codeHash) {
    return
  }

  const normalizedCodeHash = codeHash.toLowerCase()

  const matchingDeployment = (_SAFE_L2_DEPLOYMENTS as SingletonDeploymentJSON[]).find((deployment) =>
    Object.values(deployment.deployments as DeploymentRecord).some(
      ({ codeHash }) => codeHash.toLowerCase() === normalizedCodeHash,
    ),
  )

  if (!matchingDeployment) {
    return
  }

  return `${matchingDeployment.version}+L2`
}

export const hasCanonicalDeployment = (deployment: SingletonDeploymentV2 | undefined, chainId: string) => {
  const canonicalAddress = deployment?.deployments.canonical?.address

  if (!canonicalAddress) {
    return false
  }

  const networkAddresses = toNetworkAddressList(deployment.networkAddresses[chainId])

  return networkAddresses.some((networkAddress) => sameAddress(canonicalAddress, networkAddress))
}

/**
 * Returns the canonical address for a deployment on a given network if available and present,
 * otherwise returns the first network-specific address. Undefined if no deployment.
 */
export const getCanonicalOrFirstAddress = (
  deployment: SingletonDeploymentV2 | undefined,
  chainId: string,
): string | undefined => {
  if (!deployment) {
    return undefined
  }

  if (hasCanonicalDeployment(deployment, chainId)) {
    return deployment.deployments.canonical?.address
  }

  const addresses = toNetworkAddressList(deployment.networkAddresses[chainId] ?? [])
  return addresses[0]
}

/**
 * Safe versions whose canonical companion deployments (CompatibilityFallbackHandler,
 * MultiSend, SignMessageLib, …) the app trusts. Only 1.3.0+ is listed — earlier
 * versions shipped different or no canonical companion contracts. Extend this when
 * a new Safe version's contracts are rolled out.
 */
export const TRUSTED_DEPLOYMENT_VERSIONS: SafeVersion[] = ['1.3.0', '1.4.1', '1.5.0']

export type OfficialFallbackHandlerType = 'compatibility' | 'extensible' | 'token-callback'

/**
 * Identifies which official Safe fallback handler deployment an address matches on the
 * given chain, across the trusted deployment versions. The single source of truth for
 * "is this fallback handler official" — 1.5.0 ships three official handlers: the
 * Compatibility-, the Extensible- and the TokenCallbackHandler, which a recipient allowlist sets.
 *
 * Note: CoW's TWAP handler is CoW's own ExtensibleFallbackHandler instance and is NOT
 * covered here — callers that trust it must check it separately.
 *
 * @param contractAddress fallback handler address to identify
 * @param network chainId that is getting checked
 * @param isTokenCallbackHandlerOfficial whether the chain has the recipient allowlist, which sets the TokenCallbackHandler
 * @returns the matching handler type, or undefined if the address matches no official deployment
 */
export const identifyOfficialFallbackHandler = (
  contractAddress: string,
  network: string,
  isTokenCallbackHandlerOfficial = false,
): OfficialFallbackHandlerType | undefined => {
  if (
    hasMatchingDeployment(
      getCompatibilityFallbackHandlerDeployments,
      contractAddress,
      network,
      TRUSTED_DEPLOYMENT_VERSIONS,
    )
  ) {
    return 'compatibility'
  }
  if (
    hasMatchingDeployment(
      getExtensibleFallbackHandlerDeployments,
      contractAddress,
      network,
      TRUSTED_DEPLOYMENT_VERSIONS,
    )
  ) {
    return 'extensible'
  }
  if (
    isTokenCallbackHandlerOfficial &&
    hasMatchingDeployment(getTokenCallbackHandlerDeployments, contractAddress, network, TRUSTED_DEPLOYMENT_VERSIONS)
  ) {
    return 'token-callback'
  }
  return undefined
}

/** SafeToL2Setup releases, newest first. There is no 1.3.0 release — the contract was introduced with 1.4.1. */
export const SAFE_TO_L2_SETUP_VERSIONS = ['1.5.0', '1.4.1'] as const
export type SafeToL2SetupVersion = (typeof SAFE_TO_L2_SETUP_VERSIONS)[number]

/**
 * Returns the SafeToL2Setup version that pairs with the given Safe version when
 * building a (multichain) creation — 1.5.0 Safes use the 1.5.0 setup contract,
 * everything from 1.4.1 up uses the 1.4.1 one.
 *
 * Only meaningful for `safeVersion >= 1.4.1` — the setup contract does not exist
 * for earlier versions; callers gate on that before including a setup call.
 */
export const getSafeToL2SetupVersion = (safeVersion: string): SafeToL2SetupVersion =>
  semverSatisfies(safeVersion, '>=1.5.0') ? '1.5.0' : '1.4.1'

/**
 * Identifies which SafeToL2Setup release a `setup()` `to` address belongs to, or
 * undefined for addresses that are no known SafeToL2Setup deployment. Use this to
 * recognise multichain creations regardless of the Safe version they were built at.
 */
export const getSafeToL2SetupVersionByAddress = (address: string | undefined): SafeToL2SetupVersion | undefined => {
  if (!address) {
    return undefined
  }
  return SAFE_TO_L2_SETUP_VERSIONS.find((version) =>
    sameAddress(getSafeToL2SetupDeployment({ version })?.defaultAddress, address),
  )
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

export const _tryDeploymentVersions = (
  getDeployment: (filter?: DeploymentFilter) => SingletonDeployment | undefined,
  network: Chain,
  version: SafeState['version'],
): SingletonDeployment | undefined => {
  // Unsupported Safe version
  if (version === null) {
    // Assume latest version as fallback
    return getDeployment({
      version: getLatestSafeVersion(network),
      network: network.chainId,
    })
  }

  // Supported Safe version
  return getDeployment({
    version,
    network: network.chainId,
  })
}

export const _isLegacy = (safeVersion: SafeState['version']): boolean => {
  const LEGACY_VERSIONS = '<=1.0.0'
  return !!safeVersion && semverSatisfies(safeVersion, LEGACY_VERSIONS)
}

export const _isL2 = (chain: Chain, safeVersion: SafeState['version']): boolean => {
  const L2_VERSIONS = '>=1.3.0'

  // Unsupported safe version
  if (typeof safeVersion === 'undefined' || safeVersion === null) {
    return chain.l2
  }

  // We had L1 contracts on xDai, EWC and Volta so we also need to check version is after 1.3.0
  return chain.l2 && semverSatisfies(safeVersion, L2_VERSIONS)
}

export const getSafeContractDeployment = (
  chain: Chain,
  safeVersion: SafeState['version'],
): SingletonDeployment | undefined => {
  // Check if prior to 1.0.0 to keep minimum compatibility
  if (_isLegacy(safeVersion)) {
    return getSafeSingletonDeployment({ version: '1.0.0' })
  }

  const getDeployment = _isL2(chain, safeVersion) ? getSafeL2SingletonDeployment : getSafeSingletonDeployment

  return _tryDeploymentVersions(getDeployment, chain, safeVersion)
}

export const getMultiSendCallOnlyContractDeployment = (chain: Chain, safeVersion: SafeState['version']) => {
  return _tryDeploymentVersions(getMultiSendCallOnlyDeployment, chain, safeVersion)
}

export const getMultiSendContractDeployment = (chain: Chain, safeVersion: SafeState['version']) => {
  return _tryDeploymentVersions(getMultiSendDeployment, chain, safeVersion)
}

export const getFallbackHandlerContractDeployment = (chain: Chain, safeVersion: SafeState['version']) => {
  return _tryDeploymentVersions(getFallbackHandlerDeployment, chain, safeVersion)
}

export const getProxyFactoryContractDeployment = (chain: Chain, safeVersion: SafeState['version']) => {
  return _tryDeploymentVersions(getProxyFactoryDeployment, chain, safeVersion)
}

export const getSignMessageLibContractDeployment = (chain: Chain, safeVersion: SafeState['version']) => {
  return _tryDeploymentVersions(getSignMessageLibDeployment, chain, safeVersion)
}

export const getCreateCallContractDeployment = (chain: Chain, safeVersion: SafeState['version']) => {
  return _tryDeploymentVersions(getCreateCallDeployment, chain, safeVersion)
}

/**
 * Gets the canonical MultiSend address for a given version.
 * Used when a Safe on zkSync uses a canonical (EVM bytecode) mastercopy.
 */
export const getCanonicalMultiSendAddress = (version: SafeState['version']): string | undefined => {
  const [safeVersion] = (version ?? '1.3.0').split('+')
  const deployment = getMultiSendDeployments({ version: safeVersion })
  return deployment?.deployments.canonical?.address
}

type AuxiliaryContractField = keyof Pick<
  ContractNetworkConfig,
  | 'multiSendAddress'
  | 'multiSendCallOnlyAddress'
  | 'safeProxyFactoryAddress'
  | 'fallbackHandlerAddress'
  | 'signMessageLibAddress'
  | 'createCallAddress'
  | 'simulateTxAccessorAddress'
>

const BASE_DEPLOYMENT_GETTERS: Record<AuxiliaryContractField, DeploymentGetter> = {
  multiSendAddress: getMultiSendDeployments,
  multiSendCallOnlyAddress: getMultiSendCallOnlyDeployments,
  safeProxyFactoryAddress: getProxyFactoryDeployments,
  fallbackHandlerAddress: getCompatibilityFallbackHandlerDeployments,
  signMessageLibAddress: getSignMessageLibDeployments,
  createCallAddress: getCreateCallDeployments,
  simulateTxAccessorAddress: getSimulateTxAccessorDeployments,
}

/**
 * Resolves all contract addresses chain-agnostically by version + deployment type.
 * Works for any chain without needing safe-deployments to register it.
 *
 * Returns undefined only if the singleton address cannot be resolved (critical).
 * Missing auxiliary contracts are logged as warnings and omitted from the result —
 * the SDK will still init but may fail for operations that need the missing contract.
 */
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
): MasterCopyFlavour => findMasterCopyFlavour(implementation, version) ?? defaults

export const resolveChainAgnosticContractAddresses = (
  chainId: string,
  version: string,
  isL2: boolean,
  deploymentType: DeploymentType,
): ContractNetworkConfig | undefined => {
  const [cleanVersion] = version.split('+')

  const singletonGetter: DeploymentGetter = isL2 ? getSafeL2SingletonDeployments : getSafeSingletonDeployments

  // Prefer the address registered for this chainId in safe-deployments; only fall back
  // to the deployment-type address when the chain isn't registered. This ensures chains
  // like Lens (zk-stack but not flagged `zk: true` in CGW) still resolve to their
  // correct zksync aux-contract addresses via networkAddresses[chainId].
  const singletonAddress = getChainAgnosticAddress(singletonGetter({ version: cleanVersion }), chainId, deploymentType)
  if (!singletonAddress) {
    console.warn(`[resolveChainAgnostic] No singleton address for v${cleanVersion} (${deploymentType}, L2=${isL2})`)
    return undefined
  }

  const resolved: Record<string, string> = { safeSingletonAddress: singletonAddress }
  const missingContracts: string[] = []

  // Resolve auxiliary contracts — missing ones are non-fatal
  for (const [field, getter] of Object.entries(BASE_DEPLOYMENT_GETTERS)) {
    const address = getChainAgnosticAddress(getter({ version: cleanVersion }), chainId, deploymentType)
    if (address) {
      resolved[field] = address
    } else {
      missingContracts.push(field)
    }
  }

  if (missingContracts.length > 0) {
    console.warn(
      `[resolveChainAgnostic] Missing auxiliary contracts for v${cleanVersion} (${deploymentType}): ${missingContracts.join(', ')}`,
    )
  }

  return resolved as ContractNetworkConfig
}
