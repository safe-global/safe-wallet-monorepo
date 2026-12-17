import { AbiCoder, Interface, getBytes } from 'ethers'
import type { BaseTransaction } from '@safe-global/safe-apps-sdk'
import { getMultiSendCallOnlyDeployments } from '@safe-global/safe-deployments'
import {
  getCanonicalMultiSendCallOnlyAddress,
  getChainAgnosticAddress,
  getDeploymentTypeForMasterCopy,
  isCanonicalDeployment,
  isChainAgnosticVersion,
  toNetworkAddressList,
} from '@safe-global/utils/services/contracts/deploymentTypes'

const abiCoder = AbiCoder.defaultAbiCoder()

const MULTI_SEND_ABI = [
  {
    name: 'multiSend',
    type: 'function',
    inputs: [{ type: 'bytes', name: 'transactions' }],
  },
]

// Safe{Wallet} batches Safes older than MultiSendCallOnly through its first release.
const FIRST_CALL_ONLY_VERSION = '1.3.0'
const PRE_CALL_ONLY_VERSIONS = new Set(['1.0.0', '1.1.1', '1.2.0'])

type MultiSendCallOnlyTarget = {
  chainId: string
  safeVersion: string
  implementation: string
}

const getChainAgnosticCallOnlyAddress = ({ chainId, safeVersion, implementation }: MultiSendCallOnlyTarget) => {
  const { deploymentType } = getDeploymentTypeForMasterCopy(implementation, safeVersion)
  return getChainAgnosticAddress(getMultiSendCallOnlyDeployments({ version: safeVersion }), chainId, deploymentType)
}

const getPerChainCallOnlyAddress = ({ chainId, safeVersion, implementation }: MultiSendCallOnlyTarget) => {
  const canonicalAddress = isCanonicalDeployment(implementation, chainId, safeVersion)
    ? getCanonicalMultiSendCallOnlyAddress(safeVersion)
    : undefined
  if (canonicalAddress) {
    return canonicalAddress
  }

  const version = PRE_CALL_ONLY_VERSIONS.has(safeVersion) ? FIRST_CALL_ONLY_VERSION : safeVersion
  const networkAddresses = getMultiSendCallOnlyDeployments({ version, network: chainId })?.networkAddresses[chainId]
  return toNetworkAddressList(networkAddresses ?? [])[0]
}

/**
 * Resolves the MultiSendCallOnly contract that Safe{Wallet} batches through for this Safe, so a
 * simulated batch has the same `to` and the same safeTxHash as the proposed one.
 *
 * @throws if no MultiSendCallOnly deployment matches the Safe version on the chain
 */
const getMultiSendCallOnlyAddress = (target: MultiSendCallOnlyTarget): string => {
  const [safeVersion] = target.safeVersion.split('+')
  const versionedTarget = { ...target, safeVersion }
  const address = isChainAgnosticVersion(safeVersion)
    ? getChainAgnosticCallOnlyAddress(versionedTarget)
    : getPerChainCallOnlyAddress(versionedTarget)

  if (!address) {
    throw new Error(
      `No MultiSendCallOnly deployment found for Safe version ${target.safeVersion} on chain ${target.chainId}`,
    )
  }

  return address
}

const encodeMultiSendCall = (txs: BaseTransaction[]): string => {
  const joinedTxs = txs
    .map((tx) =>
      [
        abiCoder.encode(['uint8'], [0]).slice(-2),
        abiCoder.encode(['address'], [tx.to]).slice(-40),
        abiCoder.encode(['uint256'], [tx.value.toString()]).slice(-64),
        abiCoder.encode(['uint256'], [getBytes(tx.data).length]).slice(-64),
        tx.data.replace(/^0x/, ''),
      ].join(''),
    )
    .join('')

  const iface = new Interface(MULTI_SEND_ABI)
  const encodedMultiSendCallData = iface.encodeFunctionData('multiSend', [`0x${joinedTxs}`])

  return encodedMultiSendCallData
}

export { encodeMultiSendCall, getMultiSendCallOnlyAddress }
