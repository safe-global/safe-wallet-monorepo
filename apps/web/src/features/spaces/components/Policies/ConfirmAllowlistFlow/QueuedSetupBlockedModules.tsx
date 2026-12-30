import type { ReactElement } from 'react'
import LoadErrorAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/LoadErrorAlert'
import { MODULES_LOAD_ERROR_TEXT } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import BlockedModulesNotice from '../RecipientAllowlistFlow/BlockedModulesNotice'
import { useBlockedModules } from '../RecipientAllowlistFlow/hooks/useBlockedModules'
import type { QueuedSetup } from '../utils/queuedSetup'

const QueuedSetupBlockedModules = ({
  chainId,
  spendingLimitTokens,
  allowedTokens,
}: QueuedSetup & { chainId: string }): ReactElement | null => {
  const { blockedModules, isError, refetch } = useBlockedModules(spendingLimitTokens, allowedTokens)

  if (isError) {
    return <LoadErrorAlert message={MODULES_LOAD_ERROR_TEXT} onRetry={refetch} data-testid="allowlist-modules-error" />
  }
  return blockedModules ? <BlockedModulesNotice chainId={chainId} blockedModules={blockedModules} /> : null
}

export default QueuedSetupBlockedModules
