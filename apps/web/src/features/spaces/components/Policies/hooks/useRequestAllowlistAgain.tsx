import { useCallback, useContext } from 'react'
import {
  isActiveAllowlistPolicy,
  isAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import RecipientAllowlistFlow from '../RecipientAllowlistFlow'
import EditRecipientAllowlistFlow from '../RecipientAllowlistFlow/EditFlow'
import { toAllowlistRules } from '../RecipientAllowlistFlow/utils/allowlistEdit'
import RemoveAllowlistFlow from '../RemoveAllowlistFlow'

const findLiveAllowlist = (row: Policy, policies: readonly Policy[]): ActiveAllowlistPolicy | undefined =>
  policies.find(
    (policy): policy is ActiveAllowlistPolicy =>
      isActiveAllowlistPolicy(policy) &&
      !policy.scheduledChange &&
      !policy.awaitingGuardRemoval &&
      isSamePolicySafe(policy.safe, row.safe),
  )

/** Starts the flow that requests an ended change again, from the rules in force; undefined when none can be built. */
export const useRequestAllowlistAgain = (policies: readonly Policy[]): ((row: Policy) => (() => void) | undefined) => {
  const { setTxFlow } = useContext(TxModalContext)

  return useCallback(
    (row: Policy) => {
      if (!isAllowlistPolicy(row)) return undefined
      const operation = row.status === 'active' ? row.scheduledChange?.operation : row.operation
      if (operation === 'create') return () => setTxFlow(<RecipientAllowlistFlow />)

      const live = findLiveAllowlist(row, policies)
      if (!live) return undefined
      if (operation === 'update') {
        return () => setTxFlow(<EditRecipientAllowlistFlow policy={live} requested={row.data.entries} />)
      }
      const { enforcement } = live
      if (operation !== 'remove' || enforcement.via !== 'guard') return undefined
      return () =>
        setTxFlow(
          <RemoveAllowlistFlow
            chainId={live.safe.chainId}
            safeAddress={live.safe.address}
            guardAddress={enforcement.guardAddress}
            rules={toAllowlistRules(live.data.entries)}
          />,
        )
    },
    [policies, setTxFlow],
  )
}
