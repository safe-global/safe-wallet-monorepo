import { useCallback, useContext, useEffect, type PropsWithChildren } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'
import EthHashInfo from '@/components/common/EthHashInfo'
import { trackEvent } from '@/services/analytics'
import { SETTINGS_EVENTS } from '@/services/analytics/events/settings'
import { createRemoveModuleGuardTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { type RemoveModuleGuardFlowProps } from '.'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'

export const ReviewRemoveModuleGuard = ({
  params,
  onSubmit,
  children,
}: PropsWithChildren<{ params: RemoveModuleGuardFlowProps; onSubmit: () => void }>) => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()

  useEffect(() => {
    if (!safeSDK) {
      return
    }

    createRemoveModuleGuardTx().then(setSafeTx).catch(setSafeTxError)
  }, [safeSDK, setSafeTx, setSafeTxError])

  const onFormSubmit = useCallback(() => {
    trackEvent(SETTINGS_EVENTS.MODULES.REMOVE_MODULE_GUARD)
    onSubmit()
  }, [onSubmit])

  return (
    <ReviewTransaction onSubmit={onFormSubmit}>
      <Typography className="text-[var(--color-primary-light)]">Module guard</Typography>

      <EthHashInfo address={params.address} showCopyButton hasExplorer shortAddress={false} />

      <Typography className="my-4">
        Once the module guard has been removed, checks by the module guard will not be conducted before or after any
        subsequent module transactions.
      </Typography>

      {children}
    </ReviewTransaction>
  )
}
