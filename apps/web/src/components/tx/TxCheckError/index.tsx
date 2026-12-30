import type { ReactElement } from 'react'
import { useCurrentChain } from '@/hooks/useChains'
import {
  getGasLimitTooLowMessage,
  HYPERNATIVE_APPROVAL_REQUIRED_MESSAGE,
  isHypernativeGuardRevert,
  isRateLimitError,
  isRevertError,
  RATE_LIMIT_USER_MESSAGE,
} from '@/utils/transaction-errors'
import { getSpecificContractErrorMessage } from '@safe-global/utils/services/exceptions/contractErrors'
import ErrorMessage from '@/components/tx/ErrorMessage'
import { ExternalLink as ExternalLinkIcon } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { HYPERNATIVE_EVENTS } from '@/services/analytics/events/hypernative'
import Track from '@/components/common/Track'
import { useSafeShieldAssessmentUrl } from '@/features/hypernative/public/hooks/useSafeShieldAssessmentUrl'
import { SafeSDKUnavailableError } from '@/hooks/coreSDK/safeCoreSDK'
import { AllowlistError } from '@/features/policy-guard/public/services/AllowlistError'

export const TX_WILL_FAIL_MESSAGE =
  'This transaction will most likely fail. To save gas costs, reject this transaction.'

/**
 * The transaction is awaiting approval, not failing — an action to take rather than
 * a prediction. No `error` is passed to `ErrorMessage` on purpose: that drops the
 * guard line, the GS013 reference and the raw-payload Details toggle. The revert
 * still reaches Sentry via `useGasLimit`.
 */
const HypernativeApprovalRequired = (): ReactElement => {
  const assessmentUrl = useSafeShieldAssessmentUrl()

  return (
    <ErrorMessage level="error">
      {HYPERNATIVE_APPROVAL_REQUIRED_MESSAGE}

      {assessmentUrl && (
        <span className="mt-3 block">
          <Track {...HYPERNATIVE_EVENTS.EXECUTION_BLOCKED_APPROVAL_CLICKED}>
            <Button
              variant="surface"
              size="sm"
              className="gap-2"
              render={<a href={assessmentUrl} target="_blank" rel="noreferrer noopener" />}
            >
              Approve in Hypernative
              <ExternalLinkIcon />
            </Button>
          </Track>
        </span>
      )}
    </ErrorMessage>
  )
}

export const getCouldNotCheckMessage = (network?: string): string =>
  `Could not check this transaction. ${network ?? 'The network'} is not responding. Nothing was signed.`

/**
 * Renders the pre-execution validity/estimation error, keeping two separate
 * states (WA-3005 AC #8): a genuine on-chain revert (the node told us it
 * reverts) warns the transaction will fail so the user can avoid wasting gas;
 * an infrastructure failure (we could not reach the node) only says we could
 * not check — never a prediction about the transaction. A transient rate-limit
 * keeps its own dedicated copy. A revert carrying a GS code we have specific copy for
 * shows that cause instead of the prediction.
 */
const TxCheckError = ({ error, context }: { error: Error; context?: 'estimation' | 'execution' }): ReactElement => {
  const chain = useCurrentChain()

  if (isHypernativeGuardRevert(error)) {
    return <HypernativeApprovalRequired />
  }

  // The tx was never built because there is no SDK: the network is not the cause, so name the real one.
  if (error instanceof SafeSDKUnavailableError) {
    return <ErrorMessage level="error">{error.message}</ErrorMessage>
  }

  if (error instanceof AllowlistError) {
    return <ErrorMessage level="error">{error.message}</ErrorMessage>
  }

  if (isRateLimitError(error)) {
    return (
      <ErrorMessage error={error} level="warning" context={context}>
        {RATE_LIMIT_USER_MESSAGE}
      </ErrorMessage>
    )
  }

  // `useIsValidExecution` simulates with the gas limit the user set, so a node that rejects the
  // simulation on intrinsic gas answers here. That is a setting to fix, not a transaction that
  // will fail, so it must never reach the "reject this transaction" advice below.
  const gasLimitTooLow = getGasLimitTooLowMessage(error)
  if (gasLimitTooLow) {
    return (
      <ErrorMessage error={error} level="warning" context={context}>
        {gasLimitTooLow}
      </ErrorMessage>
    )
  }

  const willRevert = isRevertError(error)
  // The chain named the cause, so say it instead of predicting a failure. Codes with no copy
  // of their own keep the prediction — it is more useful than the shared fallback here.
  const contractErrorMessage = getSpecificContractErrorMessage(error, { nativeAsset: chain?.nativeCurrency.symbol })

  return (
    <ErrorMessage error={error} level={willRevert ? 'error' : 'warning'} context={context}>
      {contractErrorMessage ?? (willRevert ? TX_WILL_FAIL_MESSAGE : getCouldNotCheckMessage(chain?.chainName))}
    </ErrorMessage>
  )
}

export default TxCheckError
