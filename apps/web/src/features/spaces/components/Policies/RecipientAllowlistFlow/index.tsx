import { useCallback, useState, type ReactElement } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback, type SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { TxFlowStep } from '@/components/tx-flow/TxFlowStep'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { TxFlowType } from '@/services/analytics/types'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import CreateRecipientAllowlistPolicy from './CreateStep'
import { EditRecipientAllowlistInScope } from './EditFlow'
import { useSaveRequestsAfterSigning } from '../hooks/useSaveRequestsAfterSigning'
import ReviewRecipientAllowlist from './ReviewStep'
import { createDefaultAllowlistValues, type RecipientAllowlistFlowData } from './types'
import { CREATE_STEP_TITLE } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import { FLOW_SUBTITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'

/** The setup's tx flow, inside the scope that its CGW save reads the Safe from. */
const CreateRecipientAllowlistTxFlow = ({
  onEditAllowlist,
  onSubmit,
}: {
  onEditAllowlist: (policy: ActiveAllowlistPolicy) => void
  onSubmit?: SubmitCallback
}): ReactElement => {
  const saveRequests = useSaveRequestsAfterSigning<RecipientAllowlistFlowData>(onSubmit)
  const chainId = useSafeScope()?.chainId
  const handleSubmit = useCallback<SubmitCallbackWithData<RecipientAllowlistFlowData>>(
    (args) => {
      trackEvent(POLICY_EVENTS.RECIPIENT_ALLOWLIST_TX_SIGNED, {
        [MixpanelEventParams.CHAIN_ID]: chainId,
        [MixpanelEventParams.IS_EXECUTED]: args.isExecuted ?? false,
      })
      saveRequests(args)
    },
    [chainId, saveRequests],
  )

  return (
    <TxFlow<RecipientAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewRecipientAllowlist}
      eventCategory={TxFlowType.SETUP_SPACE_RECIPIENT_ALLOWLIST}
      initialData={{ ...createDefaultAllowlistValues(), rules: [] }}
      onSubmit={handleSubmit}
      isBatchable={false}
    >
      <TxFlowStep title={CREATE_STEP_TITLE} hideNonce>
        <CreateRecipientAllowlistPolicy onEditAllowlist={onEditAllowlist} />
      </TxFlowStep>
    </TxFlow>
  )
}

/** The SafeScopeProvider sits above TxFlow so every tx-flow provider and hook resolves the Safe picked in step 1. */
const RecipientAllowlistFlow = ({ onSubmit }: { onSubmit?: SubmitCallback }): ReactElement => {
  // A Safe picked with a live allowlist turns the setup into the edit of that allowlist
  const [editedPolicy, setEditedPolicy] = useState<ActiveAllowlistPolicy>()

  return (
    <SafeScopeProvider>
      {editedPolicy ? (
        <EditRecipientAllowlistInScope policy={editedPolicy} onSubmit={onSubmit} />
      ) : (
        <CreateRecipientAllowlistTxFlow onEditAllowlist={setEditedPolicy} onSubmit={onSubmit} />
      )}
    </SafeScopeProvider>
  )
}

export default RecipientAllowlistFlow
