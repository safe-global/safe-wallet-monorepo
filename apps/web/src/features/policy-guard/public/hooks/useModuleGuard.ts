import { skipToken } from '@reduxjs/toolkit/query'
import { SafeFeature } from '@safe-global/protocol-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { hasSafeFeature } from '@/utils/safe-versions'
import { useRereadAfterTransaction } from '../../hooks/useRereadAfterTransaction'
import { useGetGuardSlotsQuery } from '../../store/guardSlotsApi'

type UseModuleGuardResult = {
  isSupported: boolean
  /** Undefined when no module guard is set, and until the read ends */
  moduleGuard?: string
  isLoading: boolean
  error?: Error
  refetch: () => void
}

export const useModuleGuard = (): UseModuleGuardResult => {
  const { safe, safeAddress, safeLoaded } = useSafeInfo()
  const isSupported = safeLoaded && hasSafeFeature(SafeFeature.SAFE_MODULE_GUARD, safe.version)

  const customRpc = useAppSelector(selectRpc)[safe.chainId]
  const readArgs = { chainId: safe.chainId, safeAddress, txHistoryTag: safe.txHistoryTag ?? '', customRpc }
  const guardSlotsQuery = useGetGuardSlotsQuery(isSupported ? readArgs : skipToken)
  useRereadAfterTransaction(readArgs, guardSlotsQuery)

  const guardSlots = guardSlotsQuery.currentData
  const isModuleGuardSet = !!guardSlots && guardSlots.moduleGuard !== ZERO_ADDRESS

  return {
    isSupported,
    moduleGuard: isModuleGuardSet ? guardSlots.moduleGuard : undefined,
    isLoading: !guardSlots && guardSlotsQuery.isFetching,
    error: guardSlots ? undefined : (guardSlotsQuery.error as Error | undefined),
    refetch: guardSlotsQuery.refetch,
  }
}
