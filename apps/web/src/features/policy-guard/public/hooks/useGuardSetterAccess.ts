import { skipToken } from '@reduxjs/toolkit/query'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { useGetSetterPolicyQuery } from '../../store/setterPolicyApi'
import { getPolicyEngineAddress, isPolicyGuardOnChain } from '../services/policyEngineDeployments'

export type GuardSetterAccess = {
  isAllowed: boolean
  /** The policy guard answered that it refuses the call, as it does while an allowlist is in force. */
  isRefused: boolean
  error?: Error
  refetch: () => void
}

/** Whether the open Safe can call a guard setter on itself. Its transaction guard decides, also for the module guard. */
export const useGuardSetterAccess = (setterSelector: string): GuardSetterAccess => {
  const { safe, safeAddress } = useSafeInfo()
  const { chainId, txHistoryTag } = safe
  const guardAddress = safe.guard?.value
  const customRpc = useAppSelector(selectRpc)[chainId]
  const isPolicyGuard = isPolicyGuardOnChain(chainId, guardAddress)
  const {
    currentData: policy,
    error,
    refetch,
  } = useGetSetterPolicyQuery(
    guardAddress && isPolicyGuard
      ? { chainId, guardAddress, safeAddress, setterSelector, txHistoryTag: txHistoryTag ?? '', customRpc }
      : skipToken,
  )
  const isAllowedByPolicy = sameAddress(policy, getPolicyEngineAddress(chainId, 'AllowPolicy'))

  return {
    isAllowed: !isPolicyGuard || isAllowedByPolicy,
    isRefused: !!policy && !isAllowedByPolicy,
    error: policy ? undefined : (error as Error | undefined),
    refetch,
  }
}
