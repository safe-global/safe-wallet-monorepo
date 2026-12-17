import { useCallback, useContext, useEffect } from 'react'
import type { SubmitCallback } from '@/components/tx-flow/TxFlow'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'

/** Data of a flow whose transaction requests configurations that CGW stores once it is signed. */
export type WithConfigurationRequests = { configurationRequests?: PolicyConfigurationRequest[] }

/** Hands the review's requests to the flow, which stores them once the transaction is signed. */
export const useContinueWithRequests = (requests: PolicyConfigurationRequest[] | undefined): SubmitCallback => {
  const { data, onNext, setIsSubmitDisabled } = useContext(TxFlowContext)

  useEffect(() => {
    setIsSubmitDisabled(!requests)
  }, [requests, setIsSubmitDisabled])

  useEffect(() => () => setIsSubmitDisabled(false), [setIsSubmitDisabled])

  return useCallback<SubmitCallback>(() => {
    if (!requests) {
      return
    }
    onNext({ ...data, configurationRequests: requests } satisfies WithConfigurationRequests)
  }, [requests, data, onNext])
}
