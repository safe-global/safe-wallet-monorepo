import type { ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback } from '@/components/tx-flow/TxFlow'
import { TxFlowType } from '@/services/analytics/types'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import ReviewRemoveGuard from './ReviewRemoveGuard'

export type RemoveGuardFlowProps = {
  chainId: string
  safeAddress: string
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
      onSubmit={onSubmit}
    />
  </SafeScopeProvider>
)

export default RemoveGuardFlow
