import { skipToken } from '@reduxjs/toolkit/query'
import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { getPolicyGuardAddress, getPolicyGuardDelay } from '../services/policyEngineDeployments'
import { useGetGuardDelayQuery } from '../../store/guardDelayApi'

/** The deployment's known delay stands in until the chain read settles */
export const usePolicyGuardDelay = (chainId: string, guardAddress?: string): number => {
  const customRpc = useAppSelector(selectRpc)[chainId]
  const address = guardAddress || getPolicyGuardAddress(chainId)
  const { currentData } = useGetGuardDelayQuery(address ? { chainId, guardAddress: address, customRpc } : skipToken)

  return currentData ?? getPolicyGuardDelay(chainId, address) ?? POLICY_GUARD_DELAY_SECONDS
}
