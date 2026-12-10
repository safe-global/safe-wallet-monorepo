import { useState, type ReactElement } from 'react'
import { useSafesGetSafeV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/safes'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import { TxFlowStep } from '@/components/tx-flow/TxFlowStep'
import TxLayoutBase from '@/components/tx-flow/common/TxLayoutBase'
import TxCard from '@safe-global/views/components/tx-flow/common/TxCard'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { TxFlowType } from '@/services/analytics/types'
import LoadError from '@safe-global/views/features/spaces/components/Policies/components/LoadError'
import { EditModeProvider } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import { EDIT_STEP_TITLE } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import {
  EDIT_SAFE_LOAD_ERROR_TEXT,
  FLOW_SUBTITLE,
  TOKENS_LOAD_ERROR_TEXT,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import RecipientAllowlistIcon from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecipientAllowlistIcon'
import type { AllowlistEntry } from '@safe-global/views/features/spaces/components/Policies/types'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import CreateRecipientAllowlistPolicy from '../CreateStep'
import ReviewRecipientAllowlist from '../ReviewStep'
import useHeldTokenAddresses from '../hooks/useHeldTokenAddresses'
import { useSaveRequestsAfterSigning } from '../../hooks/useSaveRequestsAfterSigning'
import { toAllowlistEditValues } from '../utils/allowlistEdit'
import type { RecipientAllowlistFlowData } from '../types'

/** `TxFlow` is not mounted yet, so the wait wears its chrome. */
const Chrome = ({ children }: { children: ReactElement }): ReactElement => (
  <TxLayoutBase
    title={EDIT_STEP_TITLE}
    subtitle={FLOW_SUBTITLE}
    icon={RecipientAllowlistIcon}
    hideNonce
    hideSafeShield
    hideStatusRail
    step={0}
    stepCount={2}
    progress={0}
  >
    <TxCard>{children}</TxCard>
  </TxLayoutBase>
)

const FormSkeleton = (): ReactElement => (
  <div className="flex flex-col gap-5" data-testid="allowlist-edit-loading" aria-busy aria-live="polite">
    <Skeleton className="h-16 w-full rounded-lg" />
    <Skeleton className="h-12 w-full rounded-lg" />
    <Skeleton className="h-32 w-full rounded-xl" />
    <Skeleton className="h-32 w-full rounded-xl" />
  </div>
)

const EditTxFlow = ({ initialData }: { initialData: RecipientAllowlistFlowData }): ReactElement => {
  const saveRequests = useSaveRequestsAfterSigning<RecipientAllowlistFlowData>()

  return (
    <TxFlow<RecipientAllowlistFlowData>
      icon={RecipientAllowlistIcon}
      subtitle={FLOW_SUBTITLE}
      ReviewTransactionComponent={ReviewRecipientAllowlist}
      eventCategory={TxFlowType.EDIT_SPACE_RECIPIENT_ALLOWLIST}
      initialData={initialData}
      onSubmit={saveRequests}
      isBatchable={false}
    >
      <TxFlowStep title={EDIT_STEP_TITLE} hideNonce>
        <CreateRecipientAllowlistPolicy />
      </TxFlowStep>
    </TxFlow>
  )
}

type EditFlowProps = {
  policy: ActiveAllowlistPolicy
  /** The rules an ended request asked for, to request them again; the form starts from the rules in force otherwise. */
  requested?: AllowlistEntry[]
}

/** The form is seeded once, since `TxFlow` reads `initialData` only at mount; it waits for the tokens the form lists. */
const EditFlowBody = ({ policy, requested }: EditFlowProps): ReactElement => {
  const scope = useSafeScope()
  const heldTokens = useHeldTokenAddresses()
  // Shares the scope's own query, so a retry reloads the Safe the scope reads.
  const { refetch: refetchSafe } = useSafesGetSafeV1Query({
    chainId: policy.safe.chainId,
    safeAddress: policy.safe.address,
  })
  const [initialData, setInitialData] = useState<RecipientAllowlistFlowData>()
  const isError = heldTokens.isError || Boolean(scope?.safeError)
  const isReady = Boolean(scope?.safeLoaded) && !heldTokens.isLoading && !isError

  if (!initialData && isReady) {
    const { entries } = policy.data
    const baselineGuard = policy.enforcement.via === 'guard' ? policy.enforcement.guardAddress : undefined
    setInitialData({
      ...toAllowlistEditValues(requested ?? entries),
      rules: [],
      baseline: entries,
      baselineGuard,
    })
  }

  if (initialData) return <EditTxFlow initialData={initialData} />

  return (
    <Chrome>
      {scope?.safeError ? (
        <LoadError message={EDIT_SAFE_LOAD_ERROR_TEXT} onRetry={refetchSafe} data-testid="allowlist-edit-error" />
      ) : heldTokens.isError ? (
        <LoadError message={TOKENS_LOAD_ERROR_TEXT} onRetry={heldTokens.refetch} data-testid="allowlist-edit-error" />
      ) : (
        <FormSkeleton />
      )}
    </Chrome>
  )
}

/** The edit inside a scope already on the policy's Safe, as the setup has once it picks a Safe with an allowlist. */
export const EditRecipientAllowlistInScope = (props: EditFlowProps): ReactElement => (
  <EditModeProvider>
    <EditFlowBody {...props} />
  </EditModeProvider>
)

const EditRecipientAllowlistFlow = (props: EditFlowProps): ReactElement => (
  <SafeScopeProvider initial={{ chainId: props.policy.safe.chainId, safeAddress: props.policy.safe.address }}>
    <EditRecipientAllowlistInScope {...props} />
  </SafeScopeProvider>
)

export default EditRecipientAllowlistFlow
