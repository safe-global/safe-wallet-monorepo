import { useContext, type ReactElement } from 'react'
import { TxModalContext } from '@/components/tx-flow'
import SpendingLimitDrawer from '../SpendingLimitDrawer/SpendingLimitDrawer'
import type { ActiveDrawerPolicy } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import type { PendingSpendingLimitPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import { usePendingSpendingLimitActions } from './hooks/usePendingSpendingLimitActions'
import { useSpendingLimitDetails } from './hooks/useSpendingLimitDetails'

export type SpendingLimitDetailsProps = {
  policy: ActiveDrawerPolicy | PendingSpendingLimitPolicy
  isUnlisted?: boolean
  onClose: () => void
  /** Active policies only, and absent while the viewer may not edit: the footer renders `Edit` disabled. */
  onEdit?: () => void
  /** Active policies only: re-enables the module of an unenforced one. */
  onEnableModule?: () => void
  /** Active policies only: opens the panel of the recipient allowlist that blocks some of its tokens. */
  onOpenAllowlist?: () => void
}

const ActiveSpendingLimitDetails = ({
  policy,
  onClose,
  onEdit,
  onEnableModule,
  onOpenAllowlist,
}: {
  policy: ActiveDrawerPolicy
  onClose: () => void
  onEdit?: () => void
  onEnableModule?: () => void
  onOpenAllowlist?: () => void
}) => {
  const content = useSpendingLimitDetails(policy)
  const { txFlow } = useContext(TxModalContext)

  // Hidden rather than unmounted while the edit flow is open, so cancelling lands back on the panel.
  return (
    <SpendingLimitDrawer
      open={!txFlow}
      onClose={onClose}
      policy={policy}
      {...content}
      onEdit={onEdit}
      onEnableModule={onEnableModule}
      onOpenAllowlist={onOpenAllowlist}
    />
  )
}

const PendingSpendingLimitDetails = ({
  policy,
  isUnlisted,
  onClose,
}: {
  policy: PendingSpendingLimitPolicy
  isUnlisted?: boolean
  onClose: () => void
}) => {
  const content = useSpendingLimitDetails(policy)
  const pendingActions = usePendingSpendingLimitActions(policy, content.viewer, isUnlisted)
  const { txFlow } = useContext(TxModalContext)

  return <SpendingLimitDrawer open={!txFlow} onClose={onClose} {...content} {...pendingActions} />
}

/** Hooks cannot be conditional, so the queued-transaction reads live in their own component. */
const SpendingLimitDetails = ({
  policy,
  isUnlisted,
  onClose,
  onEdit,
  onEnableModule,
  onOpenAllowlist,
}: SpendingLimitDetailsProps): ReactElement =>
  policy.status === 'active' ? (
    <ActiveSpendingLimitDetails
      policy={policy}
      onClose={onClose}
      onEdit={onEdit}
      onEnableModule={onEnableModule}
      onOpenAllowlist={onOpenAllowlist}
    />
  ) : (
    <PendingSpendingLimitDetails policy={policy} isUnlisted={isUnlisted} onClose={onClose} />
  )

export default SpendingLimitDetails
