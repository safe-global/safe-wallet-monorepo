import { useMemo } from 'react'
import type { ModuleTransaction, TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useTransactionsGetMultipleTransactionDetailsQuery } from '@safe-global/store/gateway/transactions'
import { isPaidFromSafe } from '@safe-global/utils/utils/isPaidFromSafe'
import { findUntrustedRefund } from '@/features/fee-payment/public/utils/findUntrustedRefund'
import useChainId from '@/hooks/useChainId'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'

export type BatchTxDetailsStatus = 'loading' | 'error' | 'ready'

const toPaymentParams = ({ detailedExecutionInfo, txData }: TransactionDetails) =>
  isMultisigDetailedExecutionInfo(detailedExecutionInfo)
    ? {
        gasPrice: detailedExecutionInfo.gasPrice,
        baseGas: detailedExecutionInfo.baseGas,
        refundReceiver: detailedExecutionInfo.refundReceiver?.value,
        data: txData?.hexData,
      }
    : undefined

const paysGasFromSafe = (details: TransactionDetails): boolean => {
  const payment = toPaymentParams(details)
  return !!payment && isPaidFromSafe(payment)
}

const refundsUntrustedReceiver = (details: TransactionDetails): boolean => {
  const payment = toPaymentParams(details)
  return !!payment && !!findUntrustedRefund(payment)
}

const toStatus = (details: TransactionDetails[] | undefined, isError: boolean): BatchTxDetailsStatus => {
  if (isError) return 'error'
  return details ? 'ready' : 'loading'
}

/** Loads the details of a batch, which tell whether its transactions pay gas from the Safe, and to whom. */
const useBatchTxDetails = (txs: ModuleTransaction[], { skip }: { skip: boolean }) => {
  const chainId = useChainId()
  const { currentData, isError, refetch } = useTransactionsGetMultipleTransactionDetailsQuery(
    { chainId, txIds: txs.map((tx) => tx.transaction.id) },
    { skip: skip || !chainId },
  )

  const safePaidCount = useMemo(() => currentData?.filter(paysGasFromSafe).length ?? 0, [currentData])
  const hasUntrustedRefund = useMemo(() => currentData?.some(refundsUntrustedReceiver) ?? false, [currentData])

  return { status: toStatus(currentData, isError), safePaidCount, hasUntrustedRefund, retry: refetch }
}

export default useBatchTxDetails
