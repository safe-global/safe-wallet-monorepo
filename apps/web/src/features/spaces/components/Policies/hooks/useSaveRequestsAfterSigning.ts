import { useCallback } from 'react'
import type { SubmitCallback, SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { getSafeTxHashFromTxId } from '@/utils/transactions'
import type { WithConfigurationRequests } from './useContinueWithRequests'
import { useSaveAllowlistConfiguration } from './useSaveAllowlistConfiguration'

/**
 * The flow's submit: once its transaction is proposed or executed, CGW stores the configurations it requests. The
 * submit then goes on to `onSubmitted`.
 */
export const useSaveRequestsAfterSigning = <T extends WithConfigurationRequests>(
  onSubmitted?: SubmitCallback,
): SubmitCallbackWithData<T> => {
  const { save, fail } = useSaveAllowlistConfiguration()

  const saveRequests = useCallback<SubmitCallbackWithData<T>>(
    ({ txId, data } = {}) => {
      const requests = data?.configurationRequests ?? []
      if (requests.length === 0) {
        return
      }
      const safeTxHash = txId ? getSafeTxHashFromTxId(txId) : undefined
      if (!safeTxHash) {
        // A role execution is a module transaction, which CGW cannot read the request from
        fail(new Error(`No Safe transaction to store the configuration requests with: ${txId ?? 'no txId'}`))
        return
      }
      for (const { configurations } of requests) {
        void save(configurations, safeTxHash)
      }
    },
    [save, fail],
  )

  return useCallback<SubmitCallbackWithData<T>>(
    (submitted) => {
      saveRequests(submitted)
      onSubmitted?.({ txId: submitted.txId, isExecuted: submitted.isExecuted })
    },
    [saveRequests, onSubmitted],
  )
}
