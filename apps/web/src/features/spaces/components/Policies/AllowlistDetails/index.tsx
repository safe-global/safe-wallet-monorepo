import { useContext, type ReactElement } from 'react'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import { TxModalContext } from '@/components/tx-flow'
import type { ActiveAllowlistPolicy } from '../AllowlistDrawer/resolveState'
import AllowlistDrawer from '../AllowlistDrawer/AllowlistDrawer'
import { useAllowlistDetails } from './hooks/useAllowlistDetails'

export type AllowlistDetailsProps = {
  policy: ActiveAllowlistPolicy
  /** The Space's policies, to find the Safe's spending limits. */
  policies: Policy[]
  onClose: () => void
  justActivated?: boolean
  /** Set when the Workspace's plan does not include the allowlist: `Edit` and `Remove` stay disabled. */
  isLocked?: boolean
}

/** Active allowlists only: pending ones are not wired to CGW yet. */
const AllowlistDetails = ({
  policy,
  policies,
  onClose,
  justActivated,
  isLocked,
}: AllowlistDetailsProps): ReactElement => {
  const content = useAllowlistDetails(policy, policies)
  const { txFlow } = useContext(TxModalContext)

  return (
    <AllowlistDrawer
      open={!txFlow}
      onClose={onClose}
      policy={policy}
      {...content}
      justActivated={justActivated}
      // TODO: placeholder handlers so the buttons look live; replace with the edit and remove flows
      onEdit={isLocked ? undefined : () => console.log('Edit allowlist', policy)}
      onRemove={isLocked ? undefined : () => console.log('Remove allowlist', policy)}
    />
  )
}

export default AllowlistDetails
