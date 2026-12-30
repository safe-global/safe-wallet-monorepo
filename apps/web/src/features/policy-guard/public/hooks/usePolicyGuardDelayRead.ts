import { skipToken } from '@reduxjs/toolkit/query'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { useGetGuardDelayQuery } from '../../store/guardDelayApi'

type PolicyGuardDelayRead = { delaySeconds?: number; isError: boolean; refetch: () => void }

/** The delay as the guard on chain states it; undefined until the read answers. */
export const usePolicyGuardDelayRead = (chainId: string, guardAddress?: string): PolicyGuardDelayRead => {
  const customRpc = useAppSelector(selectRpc)[chainId]
  const { currentData, isError, refetch } = useGetGuardDelayQuery(
    guardAddress ? { chainId, guardAddress, customRpc } : skipToken,
  )

  return { delaySeconds: currentData, isError, refetch }
}
