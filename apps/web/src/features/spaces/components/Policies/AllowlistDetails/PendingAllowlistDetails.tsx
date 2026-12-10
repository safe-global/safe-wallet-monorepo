import { useContext, useMemo, type ReactElement } from 'react'
import type { PendingAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import AllowlistDrawer from '../AllowlistDrawer/AllowlistDrawer'
import CancelAllowlistFlow from '../CancelAllowlistFlow'
import ConfirmAllowlistFlow from '../ConfirmAllowlistFlow'
import { useIsWalletProposerOfSafe } from '../hooks/useIsWalletProposerOfSafe'
import { usePendingTransactionLinks } from '../hooks/usePendingTransactionLinks'
import { usePolicyDetailsBase } from '../hooks/usePolicyDetailsBase'
import { useIsBehindLowerNonce } from './hooks/useIsBehindLowerNonce'
import { useIsRequestRootMismatch } from './hooks/useIsRequestRootMismatch'
import { applyTxOutcome } from '../utils/allowlistStatus'
import { getAllowlistRowRecipients } from '../utils/allowlistIslands'
import { getCancelAllowlistRequest } from '../utils/cancelAllowlistRequest'
import type { GuardRemovalCleanup } from '../utils/mapDelayedGuardRequests'

const ENFORCED_BY = 'Safe policy contract'

export type PendingAllowlistDetailsProps = {
  policy: PendingAllowlistPolicy
  /** The row has left the list: the panel stays to report why. */
  isUnlisted?: boolean
  /** What CGW stored for the change, so the review of a queued request, or of a cancel, can list the rules of its root. */
  requestedConfigurations?: PolicyConfiguration[]
  /** A removal's second root, which a cancel of the removal withdraws with it. */
  guardRemovalCleanup?: GuardRemovalCleanup
  /** The Workspace's plan does not include policies, so the cancel of a queued apply can't be started. */
  isLocked?: boolean
  onClose: () => void
}

/** A queued allowlist transaction, such as the `applyConfiguration` of a delayed change, in the recycled pending panel. */
const PendingAllowlistDetails = ({
  policy,
  isUnlisted = false,
  requestedConfigurations,
  guardRemovalCleanup,
  isLocked,
  onClose,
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
    drawerPolicy.status === 'pending' && drawerPolicy.confirmationsSubmitted >= drawerPolicy.confirmationsRequired,
  )
  // Only a request carries just a root; an apply carries its rules in the calldata.
  const requestConfigurations = policy.step === 'request' ? requestedConfigurations : undefined
  const isConfigurationMismatch = useIsRequestRootMismatch(policy, requestConfigurations)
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
            />,
          )
      : undefined

  // Only the cancel of a queued apply reads the proposers: any other queued transaction is signed, not started.
  const isCancellable = policy.step === 'apply' && !isUnlisted
  const isProposer = useIsWalletProposerOfSafe(policy.safe, { skip: !isCancellable || base.viewer.isSigner })
  const cancelRequest = isCancellable
    ? getCancelAllowlistRequest(policy, guardRemovalCleanup, requestedConfigurations)
    : undefined
  const { enforcement } = policy
  // A signed or proposed cancel has no row of its own yet, so the panel closes rather than offer it again.
  const onCancel =
    cancelRequest && enforcement.via === 'guard'
      ? () =>
          setTxFlow(
            <CancelAllowlistFlow
              chainId={policy.safe.chainId}
              safeAddress={policy.safe.address}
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
      policy={drawerPolicy}
      viewer={{ ...viewer, isProposer }}
      onCancel={onCancel}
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
