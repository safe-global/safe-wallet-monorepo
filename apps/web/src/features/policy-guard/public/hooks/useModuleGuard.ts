import { skipToken } from '@reduxjs/toolkit/query'
import { SafeFeature } from '@safe-global/protocol-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import useChains from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { hasSafeFeature } from '@/utils/safe-versions'
import { useGetGuardSlotsQuery, type GuardSlotsArgs } from '../../store/guardSlotsApi'

type UseModuleGuardResult = {
  isSupported: boolean
  /** Undefined when no module guard is set, and until the read ends */
  moduleGuard?: string
  isLoading: boolean
  error?: Error
  refetch: () => void
}

const useGuardSlotsArgs = (isSupported: boolean): GuardSlotsArgs | typeof skipToken => {
  const { safe, safeAddress } = useSafeInfo()
  const { loading: isChainListLoading } = useChains()
  const customRpc = useAppSelector(selectRpc)[safe.chainId]

  if (!isSupported || isChainListLoading) {
    return skipToken
  }
  return { chainId: safe.chainId, safeAddress, txHistoryTag: safe.txHistoryTag ?? '', customRpc }
}

export const useModuleGuard = (): UseModuleGuardResult => {
  const { safe, safeLoaded } = useSafeInfo()
  const isSupported = safeLoaded && hasSafeFeature(SafeFeature.SAFE_MODULE_GUARD, safe.version)
  const guardSlotsQuery = useGetGuardSlotsQuery(useGuardSlotsArgs(isSupported))
  const guardSlots = guardSlotsQuery.currentData
  const isModuleGuardSet = !!guardSlots && guardSlots.moduleGuard !== ZERO_ADDRESS

  return {
    isSupported,
    moduleGuard: isModuleGuardSet ? guardSlots.moduleGuard : undefined,
    isLoading: isSupported && !guardSlots && (guardSlotsQuery.isUninitialized || guardSlotsQuery.isFetching),
    error: guardSlots ? undefined : (guardSlotsQuery.error as Error | undefined),
    refetch: guardSlotsQuery.refetch,
  }
}
