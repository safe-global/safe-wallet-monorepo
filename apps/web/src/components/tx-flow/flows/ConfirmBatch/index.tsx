import { useContext, useEffect } from 'react'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import BatchIcon from '@/public/images/common/batch.svg'
import { useDraftBatch } from '@/features/batching/public/hooks/useDraftBatch'
import { maybePlural } from '@safe-global/utils/utils/formatters'
import ReviewTransaction, { type ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import { TxFlowType } from '@/services/analytics/types'
import { TxFlow } from '../../TxFlow'
import { TxModalContext } from '@/components/tx-flow'

type ConfirmBatchProps = {
  onSubmit: () => void
}

const ConfirmBatch = (props: ReviewTransactionProps) => {
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()
  const { setTxFlow } = useContext(TxModalContext)
  const batchTxs = useDraftBatch()
  const isBatchEmpty = batchTxs.length === 0

  useEffect(() => {
    if (isBatchEmpty) {
      setTxFlow(undefined)
    }
  }, [isBatchEmpty, setTxFlow])

  useEffect(() => {
    if (!safeSDK) {
      return
    }

    const calls = batchTxs.map((tx) => tx.txData)
    createMultiSendCallOnlyTx(calls).then(setSafeTx).catch(setSafeTxError)
  }, [batchTxs, safeSDK, setSafeTx, setSafeTxError])

  return <ReviewTransaction {...props} title="Confirm batch" />
}

const ConfirmBatchFlow = ({ onSubmit }: ConfirmBatchProps) => {
  const { length } = useDraftBatch()

  return (
    <TxFlow
      icon={BatchIcon}
      subtitle={`This batch contains ${length} transaction${maybePlural(length)}`}
      eventCategory={TxFlowType.CONFIRM_BATCH}
      ReviewTransactionComponent={ConfirmBatch}
      onSubmit={onSubmit}
      isBatch
    />
  )
}

export default ConfirmBatchFlow
