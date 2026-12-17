import { useCallback, useContext, useEffect, type PropsWithChildren } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'
import EthHashInfo from '@/components/common/EthHashInfo'
import { trackEvent } from '@/services/analytics'
import { SETTINGS_EVENTS } from '@/services/analytics/events/settings'
import { createRemoveGuardTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { type RemoveGuardFlowProps } from '.'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'

export const ReviewRemoveGuard = ({
  params,
  onSubmit,
  children,
}: PropsWithChildren<{ params: RemoveGuardFlowProps; onSubmit: () => void }>) => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()

  useEffect(() => {
    if (!safeSDK) {
      return
    }

    createRemoveGuardTx().then(setSafeTx).catch(setSafeTxError)
  }, [safeSDK, setSafeTx, setSafeTxError])

  const onFormSubmit = useCallback(() => {
    trackEvent(SETTINGS_EVENTS.MODULES.REMOVE_GUARD)
    onSubmit()
  }, [onSubmit])

  return (
    <ReviewTransaction onSubmit={onFormSubmit}>
      <Typography className="text-[var(--color-primary-light)]">Transaction guard</Typography>

      <EthHashInfo address={params.address} showCopyButton hasExplorer shortAddress={false} />

      <Typography className="my-4">
        Once the transaction guard has been removed, checks by the transaction guard will not be conducted before or
        after any subsequent transactions.
      </Typography>

      {children}
    </ReviewTransaction>
  )
}
