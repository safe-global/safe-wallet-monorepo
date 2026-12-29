import { trackEvent } from '@/services/analytics'
import { RECOVERY_EVENTS } from '@/services/analytics/events/recovery'
import { useCallback, useContext, useEffect } from 'react'
import type { PropsWithChildren, ReactElement } from 'react'

import { createRemoveModuleTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { OwnerList } from '../../common/OwnerList'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { RecoveryFlowProps } from '.'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'
import { Typography } from '@safe-global/views/components/ui/typography'

export function RemoveRecoveryFlowReview({
  delayModifier,
  onSubmit,
  children,
}: PropsWithChildren<RecoveryFlowProps & { onSubmit: () => void }>): ReactElement {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()

  useEffect(() => {
    if (!safeSDK) {
      return
    }

    createRemoveModuleTx(delayModifier.address).then(setSafeTx).catch(setSafeTxError)
  }, [delayModifier.address, safeSDK, setSafeTx, setSafeTxError])

  const onFormSubmit = useCallback(() => {
    trackEvent({ ...RECOVERY_EVENTS.SUBMIT_RECOVERY_REMOVE })
    onSubmit()
  }, [onSubmit])

  return (
    <ReviewTransaction onSubmit={onFormSubmit}>
      <Typography>
        This transaction will remove the recovery module from your Safe account. You will no longer be able to recover
        your Safe account once this transaction is executed.
      </Typography>

      <OwnerList
        title="Removing Recoverer"
        owners={delayModifier.recoverers.map((recoverer) => ({ value: recoverer }))}
        className="bg-[var(--color-warning-background)]"
      />

      {children}
    </ReviewTransaction>
  )
}
