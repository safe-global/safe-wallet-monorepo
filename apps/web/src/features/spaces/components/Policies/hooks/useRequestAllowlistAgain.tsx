import { useCallback, useContext } from 'react'
import {
  isActiveAllowlistPolicy,
  isAllowlistPolicy,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import RecipientAllowlistFlow from '../RecipientAllowlistFlow'
import EditRecipientAllowlistFlow from '../RecipientAllowlistFlow/EditFlow'
import { isSameAllowlistGuard } from '../utils/mapAllowlists'
import { removeAllowlistFlowOf } from '../RemoveAllowlistFlow/removeAllowlistFlowOf'
import { hasOpenAllowlistChange, type AllowlistRow } from '../utils/allowlistStatus'
import { usePoliciesClock } from './usePoliciesClock'

const findLiveAllowlist = (row: Policy, policies: readonly Policy[]): ActiveAllowlistPolicy | undefined =>
  policies.find(
    (policy): policy is ActiveAllowlistPolicy =>
      isActiveAllowlistPolicy(policy) &&
      !policy.scheduledChange &&
      !policy.awaitingGuardRemoval &&
      isSameAllowlistGuard(policy, row),
  )

const isRequestableAgain = (row: Policy, policies: readonly Policy[], nowMs: number): row is AllowlistRow =>
  isAllowlistPolicy(row) && !row.onFormerGuard && !hasOpenAllowlistChange(policies, row, nowMs)

const requestedOperation = (row: AllowlistRow) =>
  row.status === 'active' ? row.scheduledChange?.operation : row.operation

/**
 * Starts the flow that requests an ended change again, from the rules in force; undefined when none can be built, when
 * the row is on a guard the Safe no longer has, or while another change of the Safe is still open.
 */
export const useRequestAllowlistAgain = (policies: readonly Policy[]): ((row: Policy) => (() => void) | undefined) => {
  const { setTxFlow } = useContext(TxModalContext)
  const now = usePoliciesClock()

  return useCallback(
    (row: Policy) => {
      if (!isRequestableAgain(row, policies, now)) return undefined
      const operation = requestedOperation(row)
      if (operation === 'create') return () => setTxFlow(<RecipientAllowlistFlow />)

      const live = findLiveAllowlist(row, policies)
      if (!live) return undefined
      if (operation === 'update') {
        return () => setTxFlow(<EditRecipientAllowlistFlow policy={live} requested={row.data.entries} />)
      }
      const removeFlow = operation === 'remove' ? removeAllowlistFlowOf(live) : undefined
      return removeFlow && (() => setTxFlow(removeFlow))
    },
    [policies, setTxFlow, now],
  )
}
