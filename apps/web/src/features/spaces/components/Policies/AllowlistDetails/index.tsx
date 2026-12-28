import { useContext, useMemo, type ReactElement } from 'react'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { SubmitCallback } from '@/components/tx-flow/TxFlow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import AllowlistDrawer from '../AllowlistDrawer/AllowlistDrawer'
import RemoveAllowlistFlow from '../RemoveAllowlistFlow'
import RemoveGuardFlow from '../RemoveGuardFlow'
import EditRecipientAllowlistFlow from '../RecipientAllowlistFlow/EditFlow'
import { toAllowlistRules } from '../RecipientAllowlistFlow/utils/allowlistEdit'
import { useAllowlistChangeBlock, useStuckChangeBlock } from '../hooks/useAllowlistChangeBlock'
import { usePoliciesClock } from '../hooks/usePoliciesClock'
import { useOpenRejectTransaction } from '../hooks/useOpenRejectTransaction'
import { findCancelRow } from '../utils/allowlistCancel'
import { isExpiredChange } from '../utils/allowlistStatus'
import { useAllowlistDetails } from './hooks/useAllowlistDetails'
import { useDiscardAllowlistRequest } from './hooks/useDiscardAllowlistRequest'
import { useGuardRemovalCheck } from './hooks/useGuardRemovalCheck'
import { useOpenCancelAllowlist } from './hooks/useOpenCancelAllowlist'
import { useQueuedApplyOfExpiredChange } from './hooks/useQueuedApplyOfExpiredChange'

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
  /** The Workspace's plan does not include policies, so no transaction of the allowlist can be started except a Reject. */
  isLocked?: boolean
  /** Opens the panel of another row, such as the cancel queued for this row's change. */
  onOpenPolicy?: (policy: Policy) => void
  /** A transaction started from the panel was signed, proposed or executed. */
  onTxSubmit?: SubmitCallback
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
  onOpenPolicy,
  onTxSubmit,
}: AllowlistDetailsProps): ReactElement => {
  const content = useAllowlistDetails(policy, policies)
  const now = usePoliciesClock()
  const changeBlock = useAllowlistChangeBlock(policies, policy)
  const stuckChangeBlock = useStuckChangeBlock(policies, policy)
  const cancel = useMemo(() => findCancelRow(policies, policy), [policies, policy])
  const isExpiredEditOrRemoval = isExpiredChange(policy, now) && policy.scheduledChange?.operation !== 'create'
  const queuedApply = useQueuedApplyOfExpiredChange(policy, isExpiredEditOrRemoval)
  const isQueueUnknown = typeof queuedApply === 'string'
  const onReject = useOpenRejectTransaction(policy.safe, isQueueUnknown ? undefined : queuedApply)
  const onDiscard = useDiscardAllowlistRequest(policy)
  const guardRemovalCheck = useGuardRemovalCheck(policy)
  const related = useMemo(
    () => ({ cancel, hasQueuedApply: isQueueUnknown ? queuedApply : !!queuedApply }),
    [cancel, queuedApply, isQueueUnknown],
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
              onSubmit={onTxSubmit}
            />,
          )
      : undefined

  const onCancel = useOpenCancelAllowlist(policy, requestedConfigurations, onTxSubmit)

  return (
    <AllowlistDrawer
      open={!txFlow}
      onClose={onClose}
      policy={policy}
      {...content}
      justActivated={justActivated}
      changeBlock={policy.scheduledChange ? stuckChangeBlock : changeBlock}
      isLocked={isLocked}
      onApply={onApply}
      onCancel={onCancel}
      related={related}
      onOpenPolicy={onOpenPolicy}
      onReject={onReject}
      onDiscard={onDiscard}
      onEdit={() => setTxFlow(<EditRecipientAllowlistFlow policy={policy} onSubmit={onTxSubmit} />)}
      onRemove={onRemove}
      guardRemovalCheck={guardRemovalCheck}
      onRemoveGuard={
        enforcement.via === 'guard'
          ? () => setTxFlow(<RemoveGuardFlow chainId={chainId} safeAddress={safeAddress} onSubmit={onTxSubmit} />)
          : undefined
      }
    />
  )
}

export default AllowlistDetails
