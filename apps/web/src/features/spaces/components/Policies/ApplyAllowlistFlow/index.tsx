import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback, type SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TxFlowType } from '@/services/analytics/types'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import { ALLOWLIST_CHANGE_TYPE } from '../utils/allowlistTracking'
import ReviewApplyAllowlist from './ReviewApplyAllowlist'
import type { ApplyAllowlistFlowData } from './types'

export type { ApplyAllowlistFlowData } from './types'

const trackApplySigned: SubmitCallbackWithData<ApplyAllowlistFlowData> = ({ txId, isExecuted = false, data }) => {
  // Adding to a batch submits without a txId, and signs nothing
  if (!txId) {
    return
  }
  trackEvent(POLICY_EVENTS.RECIPIENT_ALLOWLIST_APPLY_SIGNED, {
    [MixpanelEventParams.CHAIN_ID]: data?.chainId,
    [MixpanelEventParams.CHANGE_TYPE]: data && ALLOWLIST_CHANGE_TYPE[data.operation],
    [MixpanelEventParams.IS_EXECUTED]: isExecuted,
  })
}

/** Opened from the allowlist panel once the guard's delay is over. The Safe is fixed, so the flow starts at review. */
const ApplyAllowlistFlow = ({
  onSubmit,
  ...data
}: ApplyAllowlistFlowData & { onSubmit?: SubmitCallback }): ReactElement => (
  <SafeScopeProvider initial={{ chainId: data.chainId, safeAddress: data.safeAddress }}>
    <TxFlow<ApplyAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewApplyAllowlist}
      eventCategory={TxFlowType.APPLY_SPACE_RECIPIENT_ALLOWLIST}
      initialData={data}
      fixedNonce={data.nonce !== undefined}
      onSubmit={(args) => {
        trackApplySigned(args)
        onSubmit?.(args)
      }}
    />
  </SafeScopeProvider>
)

export default ApplyAllowlistFlow
