import { skipToken } from '@reduxjs/toolkit/query'
import { useSafesGetNoncesV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { POLLING_INTERVAL } from '@/config/constants'
import type { PendingAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { LowerNonceCheck } from '../../AllowlistDrawer/resolveState'

/** Whether lower-nonce transactions must execute first; only asked once `isExecutable`. */
export const useIsBehindLowerNonce = (
  { safe, nonce }: Pick<PendingAllowlistPolicy, 'safe' | 'nonce'>,
  isExecutable: boolean,
): LowerNonceCheck => {
  // Another signer can execute the transactions ahead of it from any tab.
  const { currentData, isError } = useSafesGetNoncesV1Query(
    isExecutable ? { chainId: safe.chainId, safeAddress: safe.address } : skipToken,
    { pollingInterval: POLLING_INTERVAL, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true },
  )

  if (!isExecutable) {
    return false
  }
  if (currentData) {
    return nonce > currentData.currentNonce
  }
  return isError ? 'failed' : 'loading'
}
