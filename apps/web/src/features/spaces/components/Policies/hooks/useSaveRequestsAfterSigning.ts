import { useCallback } from 'react'
import type { SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { getSafeTxHashFromTxId } from '@/utils/transactions'
import type { WithConfigurationRequests } from './useContinueWithRequests'
import { useSaveAllowlistConfiguration } from './useSaveAllowlistConfiguration'

/** The flow's submit: once its transaction is proposed or executed, CGW stores the configurations it requests. */
export const useSaveRequestsAfterSigning = <T extends WithConfigurationRequests>(): SubmitCallbackWithData<T> => {
  const { save } = useSaveAllowlistConfiguration()

  return useCallback<SubmitCallbackWithData<T>>(
    ({ txId, data } = {}) => {
      const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined
      const requests = data?.configurationRequests ?? []
      if (!safeTxHash) return
      for (const { configurations } of requests) void save(configurations, safeTxHash)
    },
    [save],
  )
}
