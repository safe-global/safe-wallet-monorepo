import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { getReadOnlyGnosisSafeContract } from '@/services/contracts/safeContracts'
import { SENTINEL_ADDRESS } from '@safe-global/utils/utils/constants'
import { toSafeSignature } from '@safe-global/utils/utils/safeTransaction'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { getTransactionDetails } from '@/utils/transactions'
import type { AddOwnerTxParams, RemoveOwnerTxParams, SwapOwnerTxParams } from '@safe-global/protocol-kit'
import type { MetaTransactionData, SafeTransaction, SafeTransactionDataPartial } from '@safe-global/types-kit'
import extractTxInfo from '../extractTxInfo'
import { getAndValidateSafeSDK } from './sdk'
import type { TxSenderScope } from '@safe-global/views/components/tx-flow/safe-scope/types'

/**
 * Create a transaction from raw params
 */
export const createTx = async (
  txParams: SafeTransactionDataPartial,
  nonce?: number,
  scope?: TxSenderScope,
): Promise<SafeTransaction> => {
  if (nonce !== undefined) {
    txParams = { ...txParams, nonce }
  }
  if (Number.isNaN(txParams.safeTxGas) || txParams.safeTxGas === 'NaN') {
    txParams = { ...txParams, safeTxGas: '0' }
  }
  const safeSDK = getAndValidateSafeSDK(scope)
  return safeSDK.createTransaction({ transactions: [txParams] })
}

/**
 * Create a multiSendCallOnly transaction from an array of MetaTransactionData and options
 * If only one tx is passed it will be created without multiSend and without onlyCalls.
 * Without a nonce, the Safe's current nonce is read from the chain.
 */
export const createMultiSendCallOnlyTx = async (
  txParams: MetaTransactionData[],
  scope?: TxSenderScope,
  nonce?: number,
): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK(scope)
  return safeSDK.createTransaction({
    transactions: txParams,
    onlyCalls: true,
    ...(nonce !== undefined && { options: { nonce } }),
  })
}

export const createRemoveOwnerTx = async (txParams: RemoveOwnerTxParams): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  return safeSDK.createRemoveOwnerTx(txParams)
}

export const createAddOwnerTx = async (
  chain: Chain,
  isDeployed: boolean,
  txParams: AddOwnerTxParams,
): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  if (isDeployed) {
    return safeSDK.createAddOwnerTx(txParams)
  }

  const safeVersion = safeSDK.getContractVersion()

  const contract = await getReadOnlyGnosisSafeContract(chain, safeVersion)
  // @ts-ignore
  const data = contract.encode('addOwnerWithThreshold', [txParams.ownerAddress, txParams.threshold])

  const tx = {
    to: await safeSDK.getAddress(),
    value: '0',
    data,
  }

  return safeSDK.createTransaction({
    transactions: [tx],
  })
}

export const createSwapOwnerTx = async (
  chain: Chain,
  isDeployed: boolean,
  txParams: SwapOwnerTxParams,
): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  if (isDeployed) {
    return safeSDK.createSwapOwnerTx(txParams)
  }

  const safeVersion = safeSDK.getContractVersion()

  const contract = await getReadOnlyGnosisSafeContract(chain, safeVersion)
  // @ts-ignore SwapOwnerTxParams is a union type and the method expects a specific one
  const data = contract.encode('swapOwner', [SENTINEL_ADDRESS, txParams.oldOwnerAddress, txParams.newOwnerAddress])

  const tx = {
    to: await safeSDK.getAddress(),
    value: '0',
    data,
  }

  return safeSDK.createTransaction({
    transactions: [tx],
  })
}

export const createUpdateThresholdTx = async (threshold: number): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  return safeSDK.createChangeThresholdTx(threshold)
}

export const createRemoveModuleTx = async (moduleAddress: string): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  return safeSDK.createDisableModuleTx(moduleAddress)
}

export const createRemoveGuardTx = async (): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  return safeSDK.createDisableGuardTx()
}

export const createRemoveModuleGuardTx = async (): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK()
  return safeSDK.createDisableModuleGuardTx()
}

/**
 * Create a rejection tx
 */
export const createRejectTx = async (nonce: number, scope?: TxSenderScope): Promise<SafeTransaction> => {
  const safeSDK = getAndValidateSafeSDK(scope)
  return safeSDK.createRejectionTransaction(nonce)
}

/**
 * Prepare a SafeTransaction from Client Gateway / Tx Queue
 */
export const createExistingTx = async (
  chainId: string,
  txId: string,
  txDetails?: TransactionDetails,
  scope?: TxSenderScope,
): Promise<SafeTransaction> => {
  // Get the tx details from the backend if not provided
  txDetails = txDetails || (await getTransactionDetails(chainId, txId))

  // Convert them to the Core SDK tx params
  const { txParams, signatures } = extractTxInfo(txDetails)

  // Create a tx and add pre-approved signatures
  const safeTx = await createTx(txParams, txParams.nonce, scope)
  Object.entries(signatures).forEach(([signer, data]) => {
    safeTx.addSignature(toSafeSignature(signer, data))
  })

  return safeTx
}
