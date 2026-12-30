import { useContext, useEffect, type ReactElement } from 'react'
import ModulesCheckAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ModulesCheckAlert'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import BlockedModulesNotice from '../RecipientAllowlistFlow/BlockedModulesNotice'
import { useBlockedModules } from '../RecipientAllowlistFlow/hooks/useBlockedModules'
import type { AllowlistTokens } from '../RecipientAllowlistFlow/utils/blockedModules'

type QueuedBlockedModulesProps = { chainId: string; allowlistTokens: AllowlistTokens }

/** Names what a queued setup or edit blocks. The signer can't continue before that is known. */
const QueuedBlockedModules = ({ chainId, allowlistTokens }: QueuedBlockedModulesProps): ReactElement => {
  const { setIsSubmitDisabled } = useContext(TxFlowContext)
  const { blockedModules, isError, refetch } = useBlockedModules(allowlistTokens)
  const isUnknown = blockedModules === undefined

  useEffect(() => {
    setIsSubmitDisabled(isUnknown)
    return () => setIsSubmitDisabled(false)
  }, [isUnknown, setIsSubmitDisabled])

  return isUnknown ? (
    <ModulesCheckAlert isError={isError} onRetry={refetch} />
  ) : (
    <BlockedModulesNotice chainId={chainId} blockedModules={blockedModules} />
  )
}

export default QueuedBlockedModules
