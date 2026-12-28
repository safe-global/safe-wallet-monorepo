import { skipToken } from '@reduxjs/toolkit/query'
import type { GuardSetterStatus } from '@safe-global/views/components/settings/GuardSetterNote'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useAppSelector } from '@/store'
import { selectRpc } from '@/store/settingsSlice'
import { useCappedReread } from '../../hooks/useCappedReread'
import { useGetSetterPolicyQuery } from '../../store/setterPolicyApi'
import { getPolicyEngineAddress, isPolicyGuardOnChain } from '../services/policyEngineDeployments'

export type GuardSetterAccess = { status: GuardSetterStatus; refetch: () => void }

type SetterPolicyRead = { currentData?: string; isFetching: boolean; error?: unknown }

const toStatus = ({ currentData: policy, isFetching, error }: SetterPolicyRead, chainId: string): GuardSetterStatus => {
  if (policy) {
    return sameAddress(policy, getPolicyEngineAddress(chainId, 'AllowPolicy')) ? 'allowed' : 'refused'
  }
  return error && !isFetching ? 'failed' : 'checking'
}

/** Whether the open Safe can call a guard setter on itself. Its transaction guard decides, also for the module guard. */
export const useGuardSetterAccess = (
  setterSelector: string,
  transactionGuard: string | undefined,
): GuardSetterAccess => {
  const { safe, safeAddress } = useSafeInfo()
  const { chainId } = safe
  const txHistoryTag = safe.txHistoryTag ?? ''
  const customRpc = useAppSelector(selectRpc)[chainId]
  const isPolicyGuard = isPolicyGuardOnChain(chainId, transactionGuard)
  const query = useGetSetterPolicyQuery(
    transactionGuard && isPolicyGuard
      ? { chainId, guardAddress: transactionGuard, safeAddress, setterSelector, txHistoryTag, customRpc }
      : skipToken,
  )
  const status = isPolicyGuard ? toStatus(query, chainId) : 'allowed'

  // A refusal may come from an RPC node a block behind the transaction that removed the rules
  const readKey = [chainId, safeAddress, setterSelector, txHistoryTag, customRpc].join(':')
  useCappedReread(status === 'refused' || status === 'failed', readKey, query.refetch)

  return { status, refetch: query.refetch }
}
