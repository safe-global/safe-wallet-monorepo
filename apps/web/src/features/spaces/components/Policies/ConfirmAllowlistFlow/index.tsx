import { useMemo, type ReactElement } from 'react'
import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import ConfirmTxFlow from '@/components/tx-flow/flows/ConfirmTx'
import type ConfirmProposedTx from '@/components/tx-flow/flows/ConfirmTx/ConfirmProposedTx'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import type { CancelAllowlistRequest } from '../utils/cancelAllowlistRequest'
import type { AllowlistTokens } from '../RecipientAllowlistFlow/utils/blockedModules'
import ReviewQueuedAllowlist from './ReviewQueuedAllowlist'

export type ConfirmAllowlistFlowProps = {
  chainId: string
  safeAddress: string
  txSummary: Transaction
  requestedConfigurations?: PolicyConfiguration[]
  /** On a queued cancel: the change it stops, so the review lists the rules of the root it withdraws. */
  cancelled?: CancelAllowlistRequest
  /** On a queued setup or edit: what the review needs to name what it blocks. */
  allowlistTokens?: AllowlistTokens
}

/** Opened from the panel of a queued allowlist transaction: the Safe is fixed, so the flow starts at review. */
const ConfirmAllowlistFlow = ({
  chainId,
  safeAddress,
  txSummary,
  requestedConfigurations,
  cancelled,
  allowlistTokens,
}: ConfirmAllowlistFlowProps): ReactElement => {
  const ReviewTransactionComponent = useMemo<typeof ConfirmProposedTx>(
    () =>
      function ReviewQueuedAllowlistStep(props) {
        return (
          <ReviewQueuedAllowlist
            {...props}
            requestedConfigurations={requestedConfigurations}
            cancelled={cancelled}
            allowlistTokens={allowlistTokens}
          />
        )
      },
    [requestedConfigurations, cancelled, allowlistTokens],
  )

  return (
    <SafeScopeProvider initial={{ chainId, safeAddress }}>
      <ConfirmTxFlow txSummary={txSummary} ReviewTransactionComponent={ReviewTransactionComponent} />
    </SafeScopeProvider>
  )
}

export default ConfirmAllowlistFlow
