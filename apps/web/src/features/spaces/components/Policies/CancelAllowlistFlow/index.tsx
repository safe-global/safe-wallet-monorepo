import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback } from '@/components/tx-flow/TxFlow'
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
      onSubmit={onSubmit}
    />
  </SafeScopeProvider>
)

export default CancelAllowlistFlow
