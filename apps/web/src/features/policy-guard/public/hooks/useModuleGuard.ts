import { skipToken } from '@reduxjs/toolkit/query'
import { SafeFeature } from '@safe-global/protocol-kit'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { hasSafeFeature } from '@/utils/safe-versions'
import { useGetGuardSlotsQuery } from '../../store/guardSlotsApi'

type UseModuleGuardResult = {
  isSupported: boolean
  /** The transaction guard from the same read; undefined when none is set, and until the read ends */
  transactionGuard?: string
  /** Undefined when no module guard is set, and until the read ends */
  moduleGuard?: string
  isLoading: boolean
  error?: Error
  refetch: () => void
}

const unlessZero = (guard: string | undefined): string | undefined => (guard === ZERO_ADDRESS ? undefined : guard)

export const useModuleGuard = (): UseModuleGuardResult => {
  const { safe, safeAddress, safeLoaded } = useSafeInfo()
  const isSupported = safeLoaded && hasSafeFeature(SafeFeature.SAFE_MODULE_GUARD, safe.version)

  const customRpc = useAppSelector(selectRpc)[safe.chainId]
  const guardSlotsQuery = useGetGuardSlotsQuery(
    isSupported ? { chainId: safe.chainId, safeAddress, txHistoryTag: safe.txHistoryTag ?? '', customRpc } : skipToken,
  )
  const guardSlots = guardSlotsQuery.currentData

  return {
    isSupported,
    transactionGuard: unlessZero(guardSlots?.txGuard),
    moduleGuard: unlessZero(guardSlots?.moduleGuard),
    isLoading: !guardSlots && guardSlotsQuery.isFetching,
    error: guardSlots ? undefined : (guardSlotsQuery.error as Error | undefined),
    refetch: guardSlotsQuery.refetch,
  }
}
