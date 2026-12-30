import { useContext, useEffect, type ReactElement } from 'react'
import RecoveryBlockedWarning from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecoveryBlockedWarning'
import RecoveryCheck from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecoveryCheck'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import { useRecoveryCheck } from '@/features/recovery/public/hooks/useRecoveryCheck'

/** The signer can't continue before it is known whether the setup blocks account recovery. */
const QueuedRecoveryWarning = (): ReactElement => {
  const { setIsSubmitDisabled } = useContext(TxFlowContext)
  const { hasRecovery, isError, refetch } = useRecoveryCheck()
  const isUnknown = hasRecovery === undefined

  useEffect(() => {
    setIsSubmitDisabled(isUnknown)
    return () => setIsSubmitDisabled(false)
  }, [isUnknown, setIsSubmitDisabled])

  return (
    <RecoveryCheck blocksRecovery={hasRecovery} isError={isError} onRetry={refetch}>
      <RecoveryBlockedWarning />
    </RecoveryCheck>
  )
}

export default QueuedRecoveryWarning
