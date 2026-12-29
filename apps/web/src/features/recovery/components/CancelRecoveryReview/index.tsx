import { trackEvent } from '@/services/analytics'
import { RECOVERY_EVENTS } from '@/services/analytics/events/recovery'
import { Typography } from '@safe-global/views/components/ui/typography'
import { useContext } from 'react'
import type { PropsWithChildren, ReactElement } from 'react'

import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import { getRecoverySkipTransaction } from '../../public/services/transaction'
import { createTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import ErrorMessage from '@/components/tx/ErrorMessage'
import type { RecoveryQueueItem } from '../../public/types'
import useAsync from '@safe-global/utils/hooks/useAsync'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'

function CancelRecoveryReview({
  recovery,
  onSubmit,
  children,
}: PropsWithChildren<{
  recovery: RecoveryQueueItem
  onSubmit: () => void
}>): ReactElement {
  const web3ReadOnly = useWeb3ReadOnly()
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()

  useAsync(async () => {
    if (!web3ReadOnly || !safeSDK) {
      return
    }
    const transaction = await getRecoverySkipTransaction(recovery, web3ReadOnly)
    createTx(transaction).then(setSafeTx).catch(setSafeTxError)
  }, [setSafeTx, setSafeTxError, recovery, web3ReadOnly, safeSDK])

  const handleSubmit = () => {
    trackEvent({ ...RECOVERY_EVENTS.SUBMIT_RECOVERY_CANCEL })
    onSubmit()
  }

  return (
    <ReviewTransaction onSubmit={handleSubmit}>
      <Typography className="mb-2">
        All actions initiated by the Recoverer will be cancelled. The current signers will remain the signers of the
        Safe account.
      </Typography>

      <ErrorMessage level="info">
        This transaction will initiate the cancellation of the{' '}
        {recovery.isMalicious ? 'malicious transaction' : 'recovery proposal'}. It requires other signer signatures in
        order to be executed.
      </ErrorMessage>

      {children}
    </ReviewTransaction>
  )
}

export default CancelRecoveryReview
