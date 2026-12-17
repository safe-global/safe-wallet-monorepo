import { type Eip1193Provider, type JsonRpcProvider } from 'ethers'
import { getAddress } from 'viem'
import { SafeWalletProvider, type WalletSDK } from '@/services/safe-wallet-provider'
import { getTransactionDetails } from '@/utils/tx-details'
import { type SafeState } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { type NextRouter } from 'next/router'
import { AppRoutes } from '@/config/routes'
import proposeTx from '@/services/tx/proposeTransaction'
import { isSmartContractWallet } from '@/utils/wallets'
import { type ConnectedWallet } from '@/hooks/wallets/useOnboard'
import { initSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { logError } from '@/services/exceptions'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { tryOffChainTxSigning } from '@/services/tx/tx-sender/sdk'
import {
  deriveEnvelopeSafeTxHash,
  splitApproveHashCalldata,
  verifyAndStripNestedTxCalldata,
  type NestedTxEnvelope,
} from '@/services/tx/nestedTxEnvelope'
import { getChildDeclared } from '@/services/tx/nestedSignerDeclared'
import { getChildWorkspaceNote } from '@/services/tx/nestedSignerWorkspaceNote'
import type { TransactionResult } from '@safe-global/types-kit'
import { withSpaceId } from '@/hooks/useUrlSpaceId'
import { getNonces } from '@/utils/transactions'

export type NestedWallet = {
  address: string
  chainId: string
  provider: Eip1193Provider | null
  isSafe: true
  threshold: number
}

// The nonce the user chose for the parent Safe tx; it applies to one tx only
export type ChosenParentSafeNonce = {
  get: () => number | undefined
  clear: () => void
}

// The child Safe tx that this parent tx approves or executes
const getChildSafeTxHash = (data: string, childTx: NestedTxEnvelope | undefined): string | undefined => {
  const approveHash = splitApproveHashCalldata(data)
  if (approveHash) {
    return approveHash.approvedHash
  }
  if (childTx) {
    return deriveEnvelopeSafeTxHash(childTx)
  }
  return undefined
}

export type NestedWalletOptions = {
  chosenNonce: ChosenParentSafeNonce
  // The zk flag of the parent Safe's chain, which the Safe SDK needs to pick its MultiSendCallOnly
  isZkChain: boolean | undefined
}

export const getNestedWallet = (
  actualWallet: ConnectedWallet,
  safeInfo: SafeState,
  web3ReadOnly: JsonRpcProvider,
  router: NextRouter,
  { chosenNonce, isZkChain }: NestedWalletOptions,
): NestedWallet => {
  let requestId = 0
  const nestedSafeSdk: WalletSDK = {
    getBySafeTxHash(safeTxHash) {
      return getTransactionDetails(safeInfo.chainId, safeTxHash)
    },
    async switchChain() {
      return Promise.reject('Switching chains is not supported yet')
    },
    getCreateCallTransaction() {
      throw new Error('Unsupported method')
    },

    async signMessage(): Promise<{ signature: string }> {
      return Promise.reject('signMessage is not supported yet')
    },

    async proxy(method, params) {
      return web3ReadOnly?.send(method, params ?? [])
    },

    async send(params) {
      const safeCoreSDK = await initSafeSDK({
        provider: web3ReadOnly,
        chainId: safeInfo.chainId,
        address: safeInfo.address.value,
        version: safeInfo.version,
        implementationVersionState: safeInfo.implementationVersionState,
        implementation: safeInfo.implementation.value,
        isZkChain,
      })

      const connectedSDK = await safeCoreSDK?.connect({ provider: actualWallet.provider })

      if (!connectedSDK) {
        return Promise.reject('Could not initialize core sdk')
      }

      // Verify and strip any nested-tx envelope; the child tx is proposed alongside the parent below
      let nestedChildTx: NestedTxEnvelope | undefined
      let childSafeTxHash: string | undefined
      const transactions = params.txs.map(({ to, value, data }: any) => {
        const { data: strippedData, childTx } = verifyAndStripNestedTxCalldata(data, {
          to,
          chainId: safeInfo.chainId,
        })
        nestedChildTx = nestedChildTx ?? childTx
        childSafeTxHash = childSafeTxHash ?? getChildSafeTxHash(data, childTx)
        return {
          to: getAddress(to),
          value: BigInt(value).toString(),
          data: strippedData,
          operation: 0,
        }
      })

      // The SDK defaults to the on-chain nonce, which collides with txs already queued in this Safe
      const nonce = chosenNonce.get() ?? (await getNonces(safeInfo.chainId, safeInfo.address.value)).recommendedNonce
      const safeTx = await connectedSDK.createTransaction({
        transactions,
        onlyCalls: true,
        options: { nonce },
      })

      const safeTxHash = await connectedSDK.getTransactionHash(safeTx)
      const declared = childSafeTxHash ? getChildDeclared(childSafeTxHash) : undefined
      // CGW saves a note on the child only when the child is proposed here as `nestedTransaction`
      const workspaceNote = nestedChildTx && childSafeTxHash ? getChildWorkspaceNote(childSafeTxHash) : undefined

      let result: TransactionResult | null = null

      try {
        if (await isSmartContractWallet(safeInfo.chainId, actualWallet.address)) {
          // With the unchecked signer, the contract call resolves once the tx
          // has been submitted in the wallet not when it has been executed

          // First we propose so the backend will pick it up
          await proposeTx(safeInfo.chainId, safeInfo.address.value, actualWallet.address, safeTx, safeTxHash, {
            nestedTransaction: nestedChildTx,
            declared,
            workspaceNote,
          })
          result = await connectedSDK.approveTransactionHash(safeTxHash)
        } else {
          // Never executed here, even at threshold 1: the user executes it from the parent Safe
          const signedTx = await tryOffChainTxSigning(safeTx, connectedSDK)
          await proposeTx(safeInfo.chainId, safeInfo.address.value, actualWallet.address, signedTx, safeTxHash, {
            nestedTransaction: nestedChildTx,
            declared,
            workspaceNote,
          })
        }
      } catch (err) {
        logError(ErrorCodes._817, err)
        throw err
      }

      chosenNonce.clear()

      return {
        safeTxHash,
        txHash: result?.hash,
      }
    },

    setSafeSettings() {
      throw new Error('setSafeSettings is not supported yet')
    },

    showTxStatus(safeTxHash) {
      router.push({
        pathname: AppRoutes.transactions.tx,
        query: withSpaceId({ safe: router.query.safe, id: safeTxHash }, router.query.spaceId),
      })
    },

    async signTypedMessage() {
      return Promise.reject('signTypedMessage is not supported yet')
    },
  }

  const nestedSafeProvider = new SafeWalletProvider(
    {
      chainId: Number(safeInfo.chainId),
      safeAddress: safeInfo.address.value,
    },
    nestedSafeSdk,
  )

  return {
    provider: {
      async request(request) {
        const result = await nestedSafeProvider.request(requestId++, request, {
          url: '',
          description: '',
          iconUrl: '',
          name: 'Nested Safe',
        })

        if ('result' in result) {
          return result.result
        }

        if ('error' in result) {
          throw new Error(result.error.message)
        }
      },
    },
    address: safeInfo.address.value,
    chainId: safeInfo.chainId,
    isSafe: true,
    threshold: safeInfo.threshold,
  }
}
