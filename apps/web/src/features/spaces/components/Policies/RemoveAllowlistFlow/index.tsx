import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback } from '@/components/tx-flow/TxFlow'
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

  return (
    <TxFlow<RemoveAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewRemoveAllowlist}
      eventCategory={TxFlowType.REMOVE_SPACE_RECIPIENT_ALLOWLIST}
      initialData={data}
      onSubmit={saveRequests}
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
