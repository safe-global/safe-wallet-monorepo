import type { ReactElement } from 'react'
import type { Transaction, TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { ExecTransaction } from '@/components/transactions/TxDetails/TxData/NestedTransaction/ExecTransaction'
import { OnChainConfirmation } from '@/components/transactions/TxDetails/TxData/NestedTransaction/OnChainConfirmation'
import { isExecTxData, isNestedConfirmationTxInfo, isOnChainConfirmationTxData } from '@/utils/transaction-guards'

/**
 * The drawer's nested slot: the child Safe's transaction behind a nested approval or execution, a skeleton while
 * the details load, and undefined (no section) when they failed or their call data is neither of the two.
 */
export const getNestedTxSlot = (
  tx: Transaction,
  details: TransactionDetails | undefined,
  detailsFailed: boolean,
): ReactElement | undefined => {
  if (!isNestedConfirmationTxInfo(tx.txInfo) || detailsFailed) return undefined
  if (!details) return <Skeleton className="h-24 w-full" />
  const { txData } = details
  // isConfirmationView only hides the call header: Summary and Transaction data already show the call
  if (isOnChainConfirmationTxData(txData)) return <OnChainConfirmation data={txData} isConfirmationView />
  if (isExecTxData(txData)) return <ExecTransaction data={txData} isConfirmationView />
  return undefined
}
