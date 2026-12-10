import { useContext, useMemo, type ReactElement } from 'react'
import {
  isAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import AllowlistDrawer from '../AllowlistDrawer/AllowlistDrawer'
import RemoveAllowlistFlow from '../RemoveAllowlistFlow'
import RemoveGuardFlow from '../RemoveGuardFlow'
import EditRecipientAllowlistFlow from '../RecipientAllowlistFlow/EditFlow'
import { toAllowlistRules } from '../RecipientAllowlistFlow/utils/allowlistEdit'
import { useAllowlistDetails } from './hooks/useAllowlistDetails'
import { usePoliciesClock } from '../hooks/usePoliciesClock'
import { isClosedAllowlistRow } from '../utils/allowlistStatus'

export type AllowlistDetailsProps = {
  policy: ActiveAllowlistPolicy
  /** The Space's policies, to find the Safe's spending limits and the row of a change to this allowlist. */
  policies: Policy[]
  onClose: () => void
  justActivated?: boolean
  /** Set once the guard's delay is over: opens the apply flow. */
  onApply?: () => void
  /** The Workspace's plan does not include policies, so no transaction of the allowlist can be started. */
  isLocked?: boolean
  /** Opens the flow that requests this row's ended change again. */
  onRequestAgain?: () => void
}

/** Active allowlists only: pending ones are not wired to CGW yet. */
const AllowlistDetails = ({
  policy,
  policies,
  onClose,
  justActivated,
  onApply,
  isLocked,
  onRequestAgain,
}: AllowlistDetailsProps): ReactElement => {
  const content = useAllowlistDetails(policy, policies)
  const now = usePoliciesClock()
  const isChangeInProgress = useMemo(
    () =>
      policies.some(
        (other) =>
          isAllowlistPolicy(other) &&
          other.id !== policy.id &&
          isSamePolicySafe(other.safe, policy.safe) &&
          !isClosedAllowlistRow(other, now),
      ),
    [policies, policy.id, policy.safe, now],
  )
  const { txFlow, setTxFlow } = useContext(TxModalContext)
  const { chainId, address: safeAddress } = policy.safe
  const { enforcement } = policy

  const onRemove =
    enforcement.via === 'guard'
      ? () =>
          setTxFlow(
            <RemoveAllowlistFlow
              chainId={chainId}
              safeAddress={safeAddress}
              guardAddress={enforcement.guardAddress}
              rules={toAllowlistRules(policy.data.entries)}
            />,
          )
      : undefined

  return (
    <AllowlistDrawer
      open={!txFlow}
      onClose={onClose}
      policy={policy}
      {...content}
      justActivated={justActivated}
      isChangeInProgress={isChangeInProgress}
      isLocked={isLocked}
      onApply={onApply}
      onEdit={() => setTxFlow(<EditRecipientAllowlistFlow policy={policy} />)}
      onRemove={onRemove}
      onRequestAgain={onRequestAgain}
      onRemoveGuard={
        enforcement.via === 'guard'
          ? () => setTxFlow(<RemoveGuardFlow chainId={chainId} safeAddress={safeAddress} />)
          : undefined
      }
    />
  )
}

export default AllowlistDetails
