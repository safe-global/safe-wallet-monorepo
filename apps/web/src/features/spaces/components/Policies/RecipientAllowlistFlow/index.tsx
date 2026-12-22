import { useState, type ReactElement } from 'react'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { TxFlow, type SubmitCallback } from '@/components/tx-flow/TxFlow'
import { TxFlowStep } from '@/components/tx-flow/TxFlowStep'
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

  return (
    <TxFlow<RecipientAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewRecipientAllowlist}
      eventCategory={TxFlowType.SETUP_SPACE_RECIPIENT_ALLOWLIST}
      initialData={{ ...createDefaultAllowlistValues(), rules: [] }}
      onSubmit={saveRequests}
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
