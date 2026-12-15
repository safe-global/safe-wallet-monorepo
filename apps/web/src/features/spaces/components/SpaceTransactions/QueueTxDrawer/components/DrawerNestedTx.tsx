import type { ReactElement } from 'react'
import type { Transaction, TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { ExecTransaction } from '@/components/transactions/TxDetails/TxData/NestedTransaction/ExecTransaction'
import { OnChainConfirmation } from '@/components/transactions/TxDetails/TxData/NestedTransaction/OnChainConfirmation'
import { isExecTxData, isNestedConfirmationTxInfo, isOnChainConfirmationTxData } from '@/utils/transaction-guards'

/** The child Safe's transaction behind a nested approval or execution, as the Safe-level details show it */
const DrawerNestedTx = ({ details }: { details?: TransactionDetails }): ReactElement | null => {
  if (!details) return <Skeleton className="h-24 w-full" />
  const { txData } = details
  if (isOnChainConfirmationTxData(txData)) return <OnChainConfirmation data={txData} isConfirmationView />
  if (isExecTxData(txData)) return <ExecTransaction data={txData} isConfirmationView />
  return null
}

/** The drawer's nested slot: only for a nested approval or execution whose details haven't failed to load */
export const getNestedTxSlot = (
  tx: Transaction,
  details: TransactionDetails | undefined,
  detailsFailed: boolean,
): ReactElement | undefined =>
  isNestedConfirmationTxInfo(tx.txInfo) && !detailsFailed ? <DrawerNestedTx details={details} /> : undefined

export default DrawerNestedTx
