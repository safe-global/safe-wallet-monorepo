import { useCallback, useContext, useEffect, useMemo } from 'react'
import type { PropsWithChildren, ReactElement } from 'react'
import type { MetaTransactionData, SafeTransaction } from '@safe-global/types-kit'

import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import useSafeInfo from '@/hooks/useSafeInfo'
import useBalances from '@/hooks/useBalances'
import { useCurrentChain } from '@/hooks/useChains'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { createNewUndeployedSafeWithoutSalt, encodeSafeCreationTx } from '@/components/new-safe/create/logic'
import { useOwnersGetSafesByOwnerV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/owners'
import { predictAddressBasedOnReplayData } from '@/features/multichain/public/utils/utils'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { createTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { createMultiSendCallOnlyTx, createTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { SetupNestedSafeFormAssetFields } from '@/components/tx-flow/flows/CreateNestedSafe/SetupNestedSafe'
import type { SetupNestedSafeForm } from '@/components/tx-flow/flows/CreateNestedSafe/SetupNestedSafe'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'
import { getLatestSafeVersion } from '@safe-global/utils/utils/chains'

export function ReviewNestedSafe({
  params,
  onSubmit,
  children,
}: PropsWithChildren<{
  params: SetupNestedSafeForm
  onSubmit: (predictedSafeAddress?: string) => void
}>): ReactElement {
  const { safeAddress, safe, safeLoaded } = useSafeInfo()
  const chain = useCurrentChain()
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()
  const { balances } = useBalances()
  const provider = useWeb3ReadOnly()
  const { currentData: ownedSafes } = useOwnersGetSafesByOwnerV1Query(
    { chainId: safe.chainId, ownerAddress: safeAddress },
    { skip: !safeLoaded },
  )
  const version = getLatestSafeVersion(chain)

  const nestedSafes = ownedSafes?.safes

  const safeAccountConfig = useMemo(() => {
    if (!chain || !nestedSafes) {
      return
    }

    const undeployedSafe = createNewUndeployedSafeWithoutSalt(
      version,
      {
        owners: [safeAddress],
        threshold: 1,
      },
      chain,
    )
    const saltNonce = Date.now().toString()

    return {
      ...undeployedSafe,
      saltNonce,
    }
  }, [chain, safeAddress, nestedSafes, version])

  const [predictedSafeAddress] = useAsync(async () => {
    if (provider && safeAccountConfig) {
      return predictAddressBasedOnReplayData(safeAccountConfig, provider)
    }
  }, [provider, safeAccountConfig])

  useEffect(() => {
    if (!chain || !safeAccountConfig || !predictedSafeAddress || !safeSDK) {
      return
    }

    const deploymentTx = {
      to: safeAccountConfig.factoryAddress,
      data: encodeSafeCreationTx(safeAccountConfig, chain),
      value: '0',
    }

    const fundingTxs: Array<MetaTransactionData> = []

    for (const asset of params.assets) {
      const token = balances.items.find((item) => {
        return item.tokenInfo.address === asset[SetupNestedSafeFormAssetFields.tokenAddress]
      })

      if (token) {
        fundingTxs.push(
          createTokenTransferParams(
            predictedSafeAddress,
            asset[SetupNestedSafeFormAssetFields.amount],
            token.tokenInfo.decimals,
            token.tokenInfo.address,
          ),
        )
      }
    }

    const createSafeTx = async (): Promise<SafeTransaction> => {
      const isMultiSend = fundingTxs.length > 0
      return isMultiSend ? createMultiSendCallOnlyTx([deploymentTx, ...fundingTxs]) : createTx(deploymentTx)
    }

    createSafeTx().then(setSafeTx).catch(setSafeTxError)
  }, [
    chain,
    params.assets,
    safeAccountConfig,
    predictedSafeAddress,
    balances.items,
    safeSDK,
    setSafeTx,
    setSafeTxError,
  ])

  const handleSubmit = useCallback(() => {
    onSubmit(predictedSafeAddress)
  }, [onSubmit, predictedSafeAddress])

  return (
    <ReviewTransaction onSubmit={handleSubmit} title="Confirm Nested Safe">
      {children}
    </ReviewTransaction>
  )
}
