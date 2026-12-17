import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type {
  MultisigExecutionDetails,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxDrawerModel } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type useSafeInfo from '@/hooks/useSafeInfo'
import {
  isBridgeOrderTxInfo,
  isMultisigDetailedExecutionInfo,
  isMultisigExecutionInfo,
} from '@/utils/transaction-guards'
import { getQueueWarnings } from '../../utils'
import type { NativeCurrency } from '../types'
import { getTxHeadline } from './headline'

type Safe = ReturnType<typeof useSafeInfo>['safe']

/** Changes when the row's summary moves: someone signed or the status changed */
export const getSummaryKey = (tx: Transaction): string => {
  const executionInfo = isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo : undefined
  return `${tx.txStatus}:${executionInfo?.confirmationsSubmitted ?? ''}`
}

export const getDrawerWarnings = (args: {
  tx: Transaction
  safeAddress: string
  chain?: Chain
  chains: Chain[]
  expired: boolean
}): ReturnType<typeof getQueueWarnings> => {
  const { tx, safeAddress, chain, chains, expired } = args
  const bridgeTo = isBridgeOrderTxInfo(tx.txInfo) ? tx.txInfo.toChain : undefined
  return getQueueWarnings({
    tx,
    safeAddress,
    checksTokens: !!chain && hasFeature(chain, FEATURES.DEFAULT_TOKENLIST),
    expired,
    unknownNetwork: !!bridgeTo && chains.length > 0 && !chains.some((known) => known.chainId === bridgeTo),
  })
}

export const getMultisigExecution = (details?: TransactionDetails): MultisigExecutionDetails | undefined =>
  isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo) ? details.detailedExecutionInfo : undefined

export const getHeader = (args: {
  tx: Transaction
  native?: NativeCurrency
  safeAddress: string
  safeName: string
  chain?: Chain
}): QueueTxDrawerModel['header'] => ({
  title: getTxHeadline(args.tx, args.native),
  safeAddress: args.safeAddress,
  subtitle: [args.safeName, args.chain?.chainName].filter(Boolean).join(' · '),
})

export const getSafeApp = (tx: Transaction): QueueTxDrawerModel['summary']['app'] =>
  tx.safeAppInfo ? { name: tx.safeAppInfo.name, logoUri: tx.safeAppInfo.logoUri ?? undefined } : undefined

type ResolveName = (address: string) => string | undefined

const getNoteAuthor = (execution: MultisigExecutionDetails | undefined, resolveName: ResolveName) => {
  const author = execution?.proposedByDelegate ?? execution?.proposer
  return author ? resolveName(author.value) || author.name || shortenAddress(author.value) : undefined
}

export const getNote = (args: {
  tx: Transaction
  chain?: Chain
  execution?: MultisigExecutionDetails
  resolveName: ResolveName
}): QueueTxDrawerModel['note'] => {
  const { tx, chain, execution, resolveName } = args
  if (!chain || !hasFeature(chain, FEATURES.TX_NOTES) || !tx.note) {
    return undefined
  }
  return {
    text: tx.note,
    author: getNoteAuthor(execution, resolveName),
    date: execution ? formatDateTime(execution.submittedAt) : undefined,
  }
}

/** The Safe version is only known when the open Safe is the transaction's */
export const getScopeSafeVersion = (safe: Safe, chainId: string): Safe['version'] | undefined =>
  safe.chainId === chainId && !!safe.address.value ? safe.version : undefined
