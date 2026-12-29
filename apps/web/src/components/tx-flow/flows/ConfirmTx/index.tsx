import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { isCancellationTxInfo, isSwapOrderTxInfo } from '@/utils/transaction-guards'
import type ConfirmProposedTx from './ConfirmProposedTx'
import ConfirmQueuedTx from './ConfirmQueuedTx'
import { useTransactionType } from '@/hooks/useTransactionType'
import SwapIcon from '@/public/images/common/swap.svg'
import { isExecutable, isMultisigExecutionInfo, isSignableBy } from '@/utils/transaction-guards'
import { useSigner } from '@/hooks/wallets/useWallet'
import useSafeInfo from '@/hooks/useSafeInfo'
import { TxFlow } from '../../TxFlow'
import { TxFlowType } from '@/services/analytics/types'

type ConfirmTxFlowProps = {
  txSummary: Transaction
  /** A flow that decodes its transaction itself, such as an allowlist setup, passes its own review. */
  ReviewTransactionComponent?: typeof ConfirmProposedTx
}

const ConfirmTxFlow = ({ txSummary, ReviewTransactionComponent = ConfirmQueuedTx }: ConfirmTxFlowProps) => {
  const { text } = useTransactionType(txSummary)
  const isSwapOrder = isSwapOrderTxInfo(txSummary.txInfo)
  const isRejection = isCancellationTxInfo(txSummary.txInfo)
  const signer = useSigner()
  const { safe } = useSafeInfo()

  const txId = txSummary.id
  const txNonce = isMultisigExecutionInfo(txSummary.executionInfo) ? txSummary.executionInfo.nonce : undefined
  const canExecute = isExecutable(txSummary, signer?.address || '', safe)
  const canSign = isSignableBy(txSummary, signer?.address || '')

  return (
    <TxFlow
      icon={isSwapOrder ? SwapIcon : undefined}
      subtitle={<>{text}&nbsp;</>}
      txId={txId}
      txNonce={txNonce}
      isExecutable={canExecute}
      onlyExecute={!canSign}
      isRejection={isRejection}
      txSummary={txSummary}
      ReviewTransactionComponent={ReviewTransactionComponent}
      eventCategory={TxFlowType.CONFIRM_TX}
    />
  )
}

export default ConfirmTxFlow
