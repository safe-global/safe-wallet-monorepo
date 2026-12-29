import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type { TokenInfo, Transaction, TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueListItem } from '../SpaceQueueTable/queueList'

/** A transaction row of the queue, with where it stands */
export type QueueTxEntry = Extract<QueueListItem, { kind: 'transaction' }>

export type NativeCurrency = Pick<TokenInfo, 'decimals' | 'symbol' | 'logoUri'>

/** What the per-type mappers read: the row's summary at once, the details once they load */
export type DrawerTxSource = {
  tx: Transaction
  details?: TransactionDetails
  /** True while the details are still to come */
  detailsLoading: boolean
  safeAddress: string
  chainId: string
  /** The Safe's chain */
  chain?: Chain
  /** Every chain the app knows, to name a bridge's destination */
  chains: Chain[]
}
