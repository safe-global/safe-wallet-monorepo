import { useContext, useMemo, type ReactElement } from 'react'
import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { SubmitCallback } from '@/components/tx-flow/TxFlow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import AllowlistDrawer from '../AllowlistDrawer/AllowlistDrawer'
import ConfirmAllowlistFlow from '../ConfirmAllowlistFlow'
import { useIsWalletProposerOfSafe } from '../hooks/useIsWalletProposerOfSafe'
import { useOpenRejectTransaction } from '../hooks/useOpenRejectTransaction'
import { usePendingTransactionLinks } from '../hooks/usePendingTransactionLinks'
import { usePolicyDetailsBase } from '../hooks/usePolicyDetailsBase'
import { useStuckChangeBlock } from '../hooks/useAllowlistChangeBlock'
import { useIsBehindLowerNonce } from './hooks/useIsBehindLowerNonce'
import { useIsRequestRootMismatch } from './hooks/useIsRequestRootMismatch'
import { useOpenCancelAllowlist } from './hooks/useOpenCancelAllowlist'
import { useQueuedRowRelations } from './hooks/useQueuedRowRelations'
import { isCancelRow } from '../utils/allowlistCancel'
import { applyTxOutcome, isFullySigned, isQueuedApply } from '../utils/allowlistStatus'
import { getQueuedCancelRequest } from '../utils/cancelAllowlistRequest'
import { getAllowlistRowRecipients } from '../utils/allowlistIslands'

const ENFORCED_BY = 'Safe policy contract'

export type PendingAllowlistDetailsProps = {
  policy: PendingAllowlistPolicy
  /** The Space's policies, to find the cancel queued for the row's change, or the change the row cancels. */
  policies: Policy[]
  /** The row has left the list: the panel stays to report why. */
  isUnlisted?: boolean
  /** What CGW stored for the change, so the review of a queued request, or of a cancel, can list the rules of its root. */
  requestedConfigurations?: PolicyConfiguration[]
  /** The Workspace's plan does not include policies, so the cancel of a queued apply can't be started. */
  isLocked?: boolean
  onClose: () => void
  /** Opens the panel of another row, such as the cancel queued for this row's change. */
  onOpenPolicy?: (policy: Policy) => void
  /** A transaction started from the panel was signed, proposed or executed. */
  onTxSubmit?: SubmitCallback
}

/** A queued allowlist transaction, such as the `applyConfiguration` of a delayed change, in the recycled pending panel. */
const PendingAllowlistDetails = ({
  policy,
  policies,
  isUnlisted = false,
  requestedConfigurations,
  isLocked,
  onClose,
  onOpenPolicy,
  onTxSubmit,
}: PendingAllowlistDetailsProps): ReactElement => {
  // A change's removed recipients are listed too, so they need names as well.
  const recipients = useMemo(() => getAllowlistRowRecipients(policy.data), [policy.data])
  const base = usePolicyDetailsBase(policy.safe, recipients)
  const { confirmationsSubmitted, viewer, transactionLink, txSummary, outcome } = usePendingTransactionLinks(
    policy,
    base.viewer,
    isUnlisted,
  )
  // A listed row already carries what its transaction says; one that left the list has no table row to agree with.
  const drawerPolicy = isUnlisted
    ? applyTxOutcome(
        { ...policy, confirmationsSubmitted: confirmationsSubmitted ?? policy.confirmationsSubmitted },
        outcome,
      )
    : policy
  const isBehindLowerNonce = useIsBehindLowerNonce(
    drawerPolicy,
    drawerPolicy.status === 'pending' && isFullySigned(drawerPolicy),
  )
  // Only a request carries just a root; an apply carries its rules in the calldata.
  const requestConfigurations = policy.step === 'request' ? requestedConfigurations : undefined
  const isConfigurationMismatch = useIsRequestRootMismatch(policy, requestConfigurations)
  const isCancel = isCancelRow(policy)
  const cancelled = isCancel ? getQueuedCancelRequest(policy, requestedConfigurations) : undefined
  const related = useQueuedRowRelations(policy, policies)
  const changeBlock = useStuckChangeBlock(policies, policy)
  const { txFlow, setTxFlow } = useContext(TxModalContext)
  const onReviewTransaction =
    txSummary && !isUnlisted
      ? () =>
          setTxFlow(
            <ConfirmAllowlistFlow
              chainId={policy.safe.chainId}
              safeAddress={policy.safe.address}
              txSummary={txSummary}
              requestedConfigurations={requestConfigurations}
              cancelled={cancelled}
            />,
          )
      : undefined

  // Only a queued apply and a queued cancel offer to start a transaction; any other queued one is signed, not started.
  const startsTransaction = (policy.step === 'apply' || isCancel) && !isUnlisted
  const isProposer = useIsWalletProposerOfSafe(policy.safe, { skip: !startsTransaction || base.viewer.isSigner })
  const openCancel = useOpenCancelAllowlist(policy, requestedConfigurations, onTxSubmit)
  const hasQueuedApply = isQueuedApply(policy) && policy.operation !== 'create'
  const onReject = useOpenRejectTransaction(
    policy.safe,
    !isUnlisted && (isCancel || hasQueuedApply) ? policy : undefined,
  )

  return (
    <AllowlistDrawer
      open={!txFlow}
      onClose={onClose}
      policy={drawerPolicy}
      viewer={{ ...viewer, isProposer }}
      onCancel={isUnlisted ? undefined : openCancel}
      related={isUnlisted ? undefined : { ...related, hasQueuedApply }}
      changeBlock={changeBlock}
      onOpenPolicy={onOpenPolicy}
      onReject={onReject}
      isLocked={isLocked}
      safe={base.safe}
      names={base.names}
      overview={{ enforcedBy: ENFORCED_BY }}
      onConnectWallet={base.onConnectWallet}
      transactionLink={transactionLink}
      onReviewTransaction={onReviewTransaction}
      failureReason={outcome === 'replaced' || outcome === 'deleted' ? outcome : undefined}
      isBehindLowerNonce={isBehindLowerNonce}
      isConfigurationMismatch={isConfigurationMismatch}
    />
  )
}

export default PendingAllowlistDetails
