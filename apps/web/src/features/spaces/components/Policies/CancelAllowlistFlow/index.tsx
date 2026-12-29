import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback, type SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TxFlowType } from '@/services/analytics/types'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import ReviewCancelAllowlist from './ReviewCancelAllowlist'
import type { CancelAllowlistFlowData } from './types'

export type { CancelAllowlistFlowData } from './types'

type CancelAllowlistFlowProps = CancelAllowlistFlowData & {
  /** The cancel was signed, proposed or executed. */
  onSubmit?: SubmitCallback
}

const trackCancelSigned: SubmitCallbackWithData<CancelAllowlistFlowData> = ({ txId, isExecuted = false, data }) => {
  // Skips when adding to batch instead of signing
  if (!txId) {
    return
  }
  trackEvent(POLICY_EVENTS.RECIPIENT_ALLOWLIST_CANCEL_SIGNED, {
    [MixpanelEventParams.CHAIN_ID]: data?.chainId,
    [MixpanelEventParams.CHANGE_TYPE]: data?.change,
    [MixpanelEventParams.IS_EXECUTED]: isExecuted,
  })
}

/** Opened from the panel of a requested change. The Safe is fixed, so the flow starts at review. */
const CancelAllowlistFlow = ({ onSubmit, ...data }: CancelAllowlistFlowProps): ReactElement => (
  <SafeScopeProvider initial={{ chainId: data.chainId, safeAddress: data.safeAddress }}>
    <TxFlow<CancelAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewCancelAllowlist}
      eventCategory={TxFlowType.CANCEL_SPACE_RECIPIENT_ALLOWLIST}
      initialData={data}
      fixedNonce={data.nonce !== undefined}
      onSubmit={(args) => {
        trackCancelSigned(args)
        onSubmit?.(args)
      }}
    />
  </SafeScopeProvider>
)

export default CancelAllowlistFlow
