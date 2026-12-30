import { useContext, useMemo, type ReactElement } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import ConfirmProposedTx from '@/components/tx-flow/flows/ConfirmTx/ConfirmProposedTx'
import type { ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import AllowlistTransactionCalls from '../RecipientAllowlistFlow/ReviewStep/AllowlistTransactionCalls'
import { describeCancelledRoot, type CancelAllowlistRequest } from '../utils/cancelAllowlistRequest'
import type { AllowlistTokens } from '../RecipientAllowlistFlow/utils/blockedModules'
import QueuedBlockedModules from './QueuedBlockedModules'

export type ReviewQueuedAllowlistProps = ReviewTransactionProps & {
  /** What CGW stored for a queued request, whose calldata carries only their root. */
  requestedConfigurations?: PolicyConfiguration[]
  /** On a queued cancel: the change it stops, whose rules CGW stored for the root the cancel withdraws. */
  cancelled?: CancelAllowlistRequest
  /** On a queued setup or edit: what the review needs to name what it blocks. */
  allowlistTokens?: AllowlistTokens
}

/** The confirm review of a queued allowlist transaction: the same decoding as the queue's review, then its calls rule by rule. */
const ReviewQueuedAllowlist = ({
  requestedConfigurations,
  cancelled,
  allowlistTokens,
  children,
  ...props
}: ReviewQueuedAllowlistProps): ReactElement => {
  const { safeTx } = useContext(SafeTxContext)
  const chainId = useSafeScope()?.chainId
  const describeRoot = useMemo(() => cancelled && describeCancelledRoot(cancelled), [cancelled])

  return (
    <ConfirmProposedTx {...props} withMultisend={false}>
      {allowlistTokens && chainId && <QueuedBlockedModules allowlistTokens={allowlistTokens} chainId={chainId} />}
      {children}
      <AllowlistTransactionCalls
        safeTx={safeTx}
        requestedConfigurations={requestedConfigurations}
        invalidatedConfigurations={cancelled?.configurations}
        describeRoot={describeRoot}
      />
    </ConfirmProposedTx>
  )
}

export default ReviewQueuedAllowlist
