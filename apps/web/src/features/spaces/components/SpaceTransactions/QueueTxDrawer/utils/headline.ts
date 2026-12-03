import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { maybePlural } from '@safe-global/utils/utils/formatters'
import {
  isBridgeOrderTxInfo,
  isCancellationTxInfo,
  isCustomTxInfo,
  isExecTxInfo,
  isIncomingTransfer,
  isLifiSwapTxInfo,
  isMigrateToL2TxInfo,
  isMultiSendTxInfo,
  isNestedConfirmationTxInfo,
  isOrderTxInfo,
  isSettingsChangeTxInfo,
  isStakingTxDepositInfo,
  isStakingTxExitInfo,
  isStakingTxWithdrawInfo,
  isTransferTxInfo,
  isVaultDepositTxInfo,
  isVaultRedeemTxInfo,
} from '@/utils/transaction-guards'
import { formatQueueAmount, getNonce, getPlainSummary, getQueueAmount, getSettingsSummary } from '../../utils'
import type { NativeCurrency } from '../types'

const withAmount = (verb: string, tx: Transaction, native?: NativeCurrency): string => {
  const amount = getQueueAmount(tx.txInfo, native)
  return amount ? `${verb} ${formatQueueAmount(amount)}` : verb
}

/** The transaction in a few words, as text: the label of a link to it from another transaction */
export const getTxHeadline = (tx: Transaction, native?: NativeCurrency): string => {
  const { txInfo } = tx
  if (isSettingsChangeTxInfo(txInfo)) return getSettingsSummary(txInfo)
  if (isCancellationTxInfo(txInfo)) {
    const nonce = getNonce(tx)
    return nonce === undefined ? 'Reject' : `Reject #${nonce}`
  }
  if (isTransferTxInfo(txInfo)) return withAmount(isIncomingTransfer(txInfo) ? 'Receive' : 'Send', tx, native)
  if (isMultiSendTxInfo(txInfo)) return `Batch of ${getPlainSummary(txInfo)}`
  if (isOrderTxInfo(txInfo)) return `Swap ${txInfo.sellToken.symbol} for ${txInfo.buyToken.symbol}`
  if (isLifiSwapTxInfo(txInfo)) return `Swap ${txInfo.fromToken.symbol} for ${txInfo.toToken.symbol}`
  if (isBridgeOrderTxInfo(txInfo)) return `Bridge ${txInfo.fromToken.symbol}`
  if (isStakingTxDepositInfo(txInfo)) return withAmount('Stake', tx, native)
  if (isStakingTxExitInfo(txInfo))
    return `Withdraw request for ${txInfo.numValidators} validator${maybePlural(txInfo.numValidators)}`
  if (isStakingTxWithdrawInfo(txInfo)) return withAmount('Claim', tx, native)
  if (isVaultDepositTxInfo(txInfo)) return withAmount('Deposit', tx, native)
  if (isVaultRedeemTxInfo(txInfo)) return withAmount('Withdraw', tx, native)
  if (isNestedConfirmationTxInfo(txInfo)) {
    return isExecTxInfo(txInfo) ? 'Execute a nested Safe transaction' : 'Approve a nested Safe transaction'
  }
  if (isCustomTxInfo(txInfo)) {
    const summary = getPlainSummary(txInfo)
    if (isMigrateToL2TxInfo(txInfo) || !summary) return summary ?? 'Contract call'
    return `Call ${summary}`
  }
  return 'Transaction'
}
