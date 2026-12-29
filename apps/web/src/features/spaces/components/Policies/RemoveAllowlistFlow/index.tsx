import { useCallback, type ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback, type SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TxFlowType } from '@/services/analytics/types'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import { useSaveRequestsAfterSigning } from '../hooks/useSaveRequestsAfterSigning'
import ReviewRemoveAllowlist from './ReviewRemoveAllowlist'
import type { RemoveAllowlistFlowData } from './types'

export type { RemoveAllowlistFlowData } from './types'

/** The removal's tx flow, inside the scope that its CGW save reads the Safe from. */
const RemoveAllowlistTxFlow = ({
  data,
  onSubmit,
}: {
  data: RemoveAllowlistFlowData
  onSubmit?: SubmitCallback
}): ReactElement => {
  const saveRequests = useSaveRequestsAfterSigning<RemoveAllowlistFlowData>(onSubmit)
  const handleSubmit = useCallback<SubmitCallbackWithData<RemoveAllowlistFlowData>>(
    (args) => {
      trackEvent(POLICY_EVENTS.RECIPIENT_ALLOWLIST_REMOVAL_SIGNED, {
        [MixpanelEventParams.CHAIN_ID]: data.chainId,
        [MixpanelEventParams.IS_EXECUTED]: args.isExecuted ?? false,
      })
      saveRequests(args)
    },
    [data.chainId, saveRequests],
  )

  return (
    <TxFlow<RemoveAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewRemoveAllowlist}
      eventCategory={TxFlowType.REMOVE_SPACE_RECIPIENT_ALLOWLIST}
      initialData={data}
      onSubmit={handleSubmit}
      isBatchable={false}
    />
  )
}

/** Opened from the allowlist panel's Remove. The Safe is fixed, so the flow starts at review. */
const RemoveAllowlistFlow = ({
  onSubmit,
  ...data
}: RemoveAllowlistFlowData & { onSubmit?: SubmitCallback }): ReactElement => (
  <SafeScopeProvider initial={{ chainId: data.chainId, safeAddress: data.safeAddress }}>
    <RemoveAllowlistTxFlow data={data} onSubmit={onSubmit} />
  </SafeScopeProvider>
)

export default RemoveAllowlistFlow
