import useAsync from '@safe-global/utils/hooks/useAsync'
import { getReadOnlyMultiSendCallOnlyContract } from '@/services/contracts/safeContracts'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { useChain } from '@/hooks/useChains'
import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'

/**
 * Hook to get the MultiSendCallOnly contract and its address.
 * The address is the one that the Safe SDK batches through for the same Safe.
 */
export const useMultiSendContract = (safe: ExtendedSafeInfo) => {
  const safeSDK = useSafeSDK()
  const isZkChain = useChain(safe.chainId)?.zk

  const [multiSendContract] = useAsync(async () => {
    if (!safe.version || !safeSDK) return
    return await getReadOnlyMultiSendCallOnlyContract(safe.version, safe.chainId, safe.implementation?.value, isZkChain)
  }, [safe.version, safe.chainId, safe.implementation?.value, isZkChain, safeSDK])

  const [multiSendContractAddress = ''] = useAsync(async () => {
    if (!multiSendContract) return ''
    return multiSendContract.getAddress()
  }, [multiSendContract])

  return { multiSendContract, multiSendContractAddress }
}
