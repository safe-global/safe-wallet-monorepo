import { useEffect } from 'react'
import ExternalStore from '@safe-global/utils/services/ExternalStore'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'

const requestedRow = new ExternalStore<string>()

/** Marks the row of a just-signed request, keyed on its safeTxHash, to open once its flow closes. */
export const focusRequestedRow = (safeTxHash: string): void => requestedRow.setStore(safeTxHash)

/** Opens the requested row's panel once the flow is closed and the row is listed (spec 5.8.2). */
export const useOpenRequestedRow = (policies: readonly Policy[], isFlowOpen: boolean, open: (row: Policy) => void) => {
  const rowId = requestedRow.useStore()

  useEffect(() => {
    if (!rowId || isFlowOpen) return
    const row = policies.find((policy) => policy.id === rowId)
    if (!row) return
    requestedRow.setStore(undefined)
    open(row)
  }, [rowId, isFlowOpen, policies, open])
}
