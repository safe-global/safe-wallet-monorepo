import type { ReactElement } from 'react'
import AcknowledgementBox from '@safe-global/views/features/spaces/components/Policies/components/AcknowledgementBox'
import ModulesCheckAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ModulesCheckAlert'
import { BLOCKED_RECOVERY_ACKNOWLEDGEMENT } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import BlockedModulesNotice from '../BlockedModulesNotice'
import type { BlockedModulesResult } from '../hooks/useBlockedModules'

type BlockedModulesFieldProps = BlockedModulesResult & {
  chainId: string
  isRecoveryAcknowledged: boolean
  onRecoveryAcknowledgedChange: (isAcknowledged: boolean) => void
}

/** The modules that the allowlist blocks, with a confirmation of its own when account recovery is one of them. */
const BlockedModulesField = ({
  chainId,
  blockedModules,
  isError,
  refetch,
  isRecoveryAcknowledged,
  onRecoveryAcknowledgedChange,
}: BlockedModulesFieldProps): ReactElement => {
  if (!blockedModules) {
    return <ModulesCheckAlert isError={isError} onRetry={refetch} />
  }

  const notice = <BlockedModulesNotice chainId={chainId} blockedModules={blockedModules} />
  return blockedModules.hasRecovery ? (
    <AcknowledgementBox
      acknowledgement={{ summary: notice, label: BLOCKED_RECOVERY_ACKNOWLEDGEMENT }}
      isAcknowledged={isRecoveryAcknowledged}
      onAcknowledgedChange={onRecoveryAcknowledgedChange}
    />
  ) : (
    notice
  )
}

export default BlockedModulesField
