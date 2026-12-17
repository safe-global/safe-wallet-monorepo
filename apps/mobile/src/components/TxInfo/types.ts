import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { TxType } from '@/src/hooks/useTransactionType'

export type TxCardPress = { tx: Transaction; type?: TxType }
