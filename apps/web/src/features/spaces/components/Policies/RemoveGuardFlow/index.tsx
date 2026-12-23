import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback, type SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TxFlowType } from '@/services/analytics/types'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import ReviewRemoveGuard from './ReviewRemoveGuard'

export type RemoveGuardFlowProps = {
  chainId: string
  safeAddress: string
}

const trackGuardRemovalSigned: SubmitCallbackWithData<RemoveGuardFlowProps> = ({ isExecuted = false, data }) => {
  trackEvent(POLICY_EVENTS.POLICY_GUARD_REMOVAL_SIGNED, {
    [MixpanelEventParams.CHAIN_ID]: data?.chainId,
    [MixpanelEventParams.IS_EXECUTED]: isExecuted,
  })
}

/** Opened from the allowlist panel once a removal is applied. The Safe is fixed, so the flow starts at review. */
const RemoveGuardFlow = ({
  onSubmit,
  ...props
}: RemoveGuardFlowProps & { onSubmit?: SubmitCallback }): ReactElement => (
  <SafeScopeProvider initial={{ chainId: props.chainId, safeAddress: props.safeAddress }}>
    <TxFlow<RemoveGuardFlowProps>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewRemoveGuard}
      eventCategory={TxFlowType.REMOVE_SPACE_POLICY_GUARD}
      initialData={props}
      onSubmit={(args) => {
        trackGuardRemovalSigned(args)
        onSubmit?.(args)
      }}
    />
  </SafeScopeProvider>
)

export default RemoveGuardFlow
