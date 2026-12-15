import { useCallback } from 'react'
import type { SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { getSafeTxHashFromTxId } from '@/utils/transactions'
import type { WithConfigurationRequests } from './useContinueWithRequests'
import { useSaveAllowlistConfiguration } from './useSaveAllowlistConfiguration'
import { focusRequestedRow } from './useRequestedRowFocus'

/** The flow's submit: once its transaction is proposed or executed, CGW stores the configurations it requests. */
export const useSaveRequestsAfterSigning = <T extends WithConfigurationRequests>(): SubmitCallbackWithData<T> => {
  const { save, fail } = useSaveAllowlistConfiguration()

  return useCallback<SubmitCallbackWithData<T>>(
    ({ txId, data } = {}) => {
      const requests = data?.configurationRequests ?? []
      if (requests.length === 0) return
      const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined
      if (!safeTxHash) {
        // A role execution is a module transaction, which CGW cannot read the request from
        fail(new Error(`No Safe transaction to store the configuration requests with: ${txId ?? 'no txId'}`))
        return
      }
      for (const { configurations } of requests) void save(configurations, safeTxHash)
      focusRequestedRow(safeTxHash)
    },
    [save, fail],
  )
}
