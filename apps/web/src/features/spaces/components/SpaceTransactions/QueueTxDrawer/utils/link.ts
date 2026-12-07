import { TX_QUERY_PARAM } from '../hooks/useQueueTxDrawerUrl'

/** The page's address with only the open transaction: a flow's `safe` and `chain` don't belong in a shared link */
export const getDrawerLink = (href: string, txId: string): string => {
  const url = new URL(href)
  url.searchParams.delete('safe')
  url.searchParams.delete('chain')
  url.searchParams.set(TX_QUERY_PARAM, txId)
  return url.toString()
}
