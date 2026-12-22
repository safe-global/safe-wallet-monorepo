import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { isAwaitingExecution } from '@/utils/transaction-guards'
import ExecuteTxButton from '../ExecuteTxButton'
import SignTxButton from '../SignTxButton'
import { useAppSelector } from '@/store'
import { PendingStatus, selectPendingTxById } from '@/store/pendingTxsSlice'
import SpeedUpMonitor from '@/features/speedup/public/components/SpeedUpMonitor'

const QueueActions = ({ tx, dense = false, signHint }: { tx: Transaction; dense?: boolean; signHint?: string }) => {
  const awaitingExecution = isAwaitingExecution(tx.txStatus)
  const pendingTx = useAppSelector((state) => selectPendingTxById(state, tx.id))
  let ExecutionComponent = null
  if (!pendingTx) {
    ExecutionComponent = <SignTxButton txSummary={tx} compact dense={dense} hint={signHint} />
    if (awaitingExecution) {
      ExecutionComponent = <ExecuteTxButton txSummary={tx} compact dense={dense} />
    }
  }

  const showSpeedUp = pendingTx?.status === PendingStatus.PROCESSING

  if (!ExecutionComponent && !showSpeedUp) {
    return null
  }

  return (
    <div data-testid="tx-actions" className="flex items-center">
      {ExecutionComponent}
      {showSpeedUp && <SpeedUpMonitor txId={tx.id} pendingTx={pendingTx} modalTrigger="alertButton" />}
    </div>
  )
}

export default QueueActions
