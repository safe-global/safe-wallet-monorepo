import {
  useDelegatesGetDelegatesV2Query,
  useDelegatesGetDelegatesV3Query,
} from '@safe-global/store/gateway/AUTO_GENERATED/delegates'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import { useChain } from '@/hooks/useChains'
import useWallet from '@/hooks/wallets/useWallet'

/** Undefined until the proposers of the Safe have loaded. The request is the one a transaction flow makes. */
export const useIsWalletProposerOfSafe = (
  { chainId, address }: { chainId: string; address: string },
  { skip = false }: { skip?: boolean } = {},
): boolean | undefined => {
  const wallet = useWallet()
  const chain = useChain(chainId)
  const isQueueService = chain ? hasFeature(chain, FEATURES.QUEUE_SERVICE) : undefined
  const isSkipped = skip || !wallet || isQueueService === undefined

  const queryArg = { chainId, safe: address }
  const transactionServiceResult = useDelegatesGetDelegatesV2Query(queryArg, { skip: isSkipped || isQueueService })
  const queueServiceResult = useDelegatesGetDelegatesV3Query(queryArg, { skip: isSkipped || !isQueueService })
  const { currentData, isError } = isQueueService ? queueServiceResult : transactionServiceResult

  if (currentData) return currentData.results.some(({ delegate }) => sameAddress(delegate, wallet?.address))

  return isError ? false : undefined
}
