import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { TxFlowType } from '@/services/analytics/types'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import CancelServedFinish from './CancelServedFinish'
import ReviewCancelAllowlist from './ReviewCancelAllowlist'
import type { CancelAllowlistFlowData } from './types'

export type { CancelAllowlistFlowData } from './types'

type CancelAllowlistFlowProps = CancelAllowlistFlowData & {
  /** The cancel was signed, proposed or executed. */
  onSubmit?: () => void
}

/** Opened from the panel of a requested change. The Safe is fixed, so the flow starts at review. */
const CancelAllowlistFlow = ({ onSubmit, ...data }: CancelAllowlistFlowProps): ReactElement => {
  const safe = { chainId: data.chainId, address: data.safeAddress }
  const roots = data.roots.map(({ root }) => root)

  return (
    <SafeScopeProvider initial={{ chainId: data.chainId, safeAddress: data.safeAddress }}>
      <TxFlow<CancelAllowlistFlowData>
        icon={RecipientAllowlistIcon}
        subtitle={FLOW_SUBTITLE}
        ReviewTransactionComponent={ReviewCancelAllowlist}
        eventCategory={TxFlowType.CANCEL_SPACE_RECIPIENT_ALLOWLIST}
        initialData={data}
        fixedNonce={data.nonce !== undefined}
        onSubmit={onSubmit}
        renderFinish={(finish) => (
          <CancelServedFinish safe={safe} roots={roots}>
            {finish}
          </CancelServedFinish>
        )}
      />
    </SafeScopeProvider>
  )
}

export default CancelAllowlistFlow
