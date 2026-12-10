import { useContext, useMemo, type ReactElement } from 'react'
import {
  isAllowlistPolicy,
  isSamePolicySafe,
  type Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import AllowlistDrawer from '../AllowlistDrawer/AllowlistDrawer'
import CancelAllowlistFlow from '../CancelAllowlistFlow'
import RemoveAllowlistFlow from '../RemoveAllowlistFlow'
import RemoveGuardFlow from '../RemoveGuardFlow'
import EditRecipientAllowlistFlow from '../RecipientAllowlistFlow/EditFlow'
import { toAllowlistRules } from '../RecipientAllowlistFlow/utils/allowlistEdit'
import { getCancelAllowlistRequest } from '../utils/cancelAllowlistRequest'
import { useAllowlistDetails } from './hooks/useAllowlistDetails'
import { useDiscardAllowlistRequest } from './hooks/useDiscardAllowlistRequest'

export type AllowlistDetailsProps = {
  policy: ActiveAllowlistPolicy
  /** The Space's policies, to find the Safe's spending limits and the row of a change to this allowlist. */
  policies: Policy[]
  onClose: () => void
  justActivated?: boolean
  /** Set once the guard's delay is over: opens the apply flow. */
  onApply?: () => void
  /** What CGW stored for the requested change, so the review of its cancel can list the rules of its root. */
  requestedConfigurations?: PolicyConfiguration[]
  /** The Workspace's plan does not include policies, so no transaction of the allowlist can be started. */
  isLocked?: boolean
}

/** Active allowlists only: pending ones are not wired to CGW yet. */
const AllowlistDetails = ({
  policy,
  policies,
  onClose,
  justActivated,
  onApply,
  requestedConfigurations,
  isLocked,
}: AllowlistDetailsProps): ReactElement => {
  const content = useAllowlistDetails(policy, policies)
  const isChangeInProgress = useMemo(
    () =>
      policies.some(
        (other) => isAllowlistPolicy(other) && other.id !== policy.id && isSamePolicySafe(other.safe, policy.safe),
      ),
    [policies, policy.id, policy.safe],
  )
  const onDiscard = useDiscardAllowlistRequest(policy)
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

  const cancelRequest = getCancelAllowlistRequest(policy, undefined, requestedConfigurations)
  // A signed or proposed cancel has no row of its own yet, so the panel closes rather than offer it again.
  const onCancel =
    cancelRequest && enforcement.via === 'guard'
      ? () =>
          setTxFlow(
            <CancelAllowlistFlow
              chainId={chainId}
              safeAddress={safeAddress}
              guardAddress={enforcement.guardAddress}
              {...cancelRequest}
              onSubmit={onClose}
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
      onCancel={onCancel}
      onEdit={() => setTxFlow(<EditRecipientAllowlistFlow policy={policy} />)}
      onRemove={onRemove}
      onDiscard={onDiscard}
      onRemoveGuard={
        enforcement.via === 'guard'
          ? () => setTxFlow(<RemoveGuardFlow chainId={chainId} safeAddress={safeAddress} />)
          : undefined
      }
    />
  )
}

export default AllowlistDetails
