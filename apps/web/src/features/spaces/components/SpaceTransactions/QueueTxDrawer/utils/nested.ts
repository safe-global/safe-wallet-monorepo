import type { Transaction, TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type {
  QueueTxRow,
  QueueTxSecurityIssue,
  QueueTxValue,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import {
  TypeSectionKind,
  type QueueTxNested,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { AppRoutes } from '@/config/routes'
import { withSpaceIdInUrl } from '@/hooks/useUrlSpaceId'
import { isCustomTxInfo, isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { withAddressBookNames } from './addressBookNames'
import { LOADING, text, UNAVAILABLE } from './format'
import { getTxHeadline } from './headline'
import { getSecurityIssues } from './issues'
import { getDrawerWarnings } from './modelSections'
import { getFlowRows, getTypeRows } from './summary'
import { getTypeSection } from './typeSection'

// Selector and four arguments; the rest is one click away through Open
const MAX_DATA_LENGTH = 266

/** The transaction a nested Safe approval or execution runs, as far as it has loaded */
export type NestedChild = { state: 'loading' } | { state: 'error' } | { state: 'ready'; details: TransactionDetails }

/** The transaction the original approves or executes, when the original is itself nested */
export type NestedInner = { kind: 'approval' | 'execution'; child: NestedChild }

type NestedContext = {
  chainId: string
  chain?: Chain
  chains: Chain[]
  native?: NativeCurrency
  resolveName: (address: string) => string | undefined
  inner?: NestedInner
}

/** Maps the original transaction with the drawer's own mappers, so it reads like the drawer's sections */
export const getNestedTx = (child: NestedChild, context: NestedContext): QueueTxNested => {
  if (child.state !== 'ready') {
    return child
  }
  const { details } = child
  const { chainId, chain, chains, native, resolveName, inner } = context
  const tx = toTransaction(details)
  const source: DrawerTxSource = {
    tx,
    details,
    detailsLoading: false,
    safeAddress: details.safeAddress,
    chainId,
    chain,
    chains,
  }
  const section = withAddressBookNames(
    getTypeSection(source, { native, expired: false, detailsError: false }),
    resolveName,
  )
  // The child has no drawer header, so its title leads, as on the Safe level
  const lead: QueueTxRow[] = [
    { id: 'action', label: 'Action', value: text(getTxHeadline(tx, native)) },
    ...getFlowRows(source),
  ]
  const rows = [...lead, ...getTypeRows(source, native), ...getInnerRows(inner, native)]
  if (section.kind === TypeSectionKind.NONE) {
    return { state: 'ready', section, rows: [...rows, ...getDataRows(details)] }
  }
  return { state: 'ready', section: withRows(section, rows, getDataRows(details)), rows: [] }
}

/** The child's own nonce and threshold, so a rejection names its nonce and a signer change its current threshold */
const toTransaction = (details: TransactionDetails): Transaction => {
  const execution = isMultisigDetailedExecutionInfo(details.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  return {
    id: details.txId,
    txInfo: details.txInfo,
    timestamp: 0,
    txStatus: details.txStatus,
    executionInfo: execution && {
      type: 'MULTISIG',
      nonce: execution.nonce,
      confirmationsRequired: execution.confirmationsRequired,
      confirmationsSubmitted: execution.confirmations.length,
    },
  }
}

const getInnerValue = (child: NestedChild, native?: NativeCurrency): QueueTxValue => {
  if (child.state === 'ready') {
    return text(getTxHeadline(toTransaction(child.details), native))
  }
  return child.state === 'loading' ? LOADING : UNAVAILABLE
}

/** Names what a nested original approves, one level down; deeper levels are on its own page */
const getInnerRows = (inner: NestedInner | undefined, native?: NativeCurrency): QueueTxRow[] =>
  inner
    ? [
        {
          id: 'inner',
          label: inner.kind === 'execution' ? 'Executes' : 'Approves',
          value: getInnerValue(inner.child, native),
        },
      ]
    : []

const getDataRows = (details: TransactionDetails): QueueTxRow[] => {
  const hex = details.txData?.hexData
  if (!isCustomTxInfo(details.txInfo) || details.txData?.dataDecoded || !hex || hex === '0x') {
    return []
  }
  return [
    {
      label: 'Data',
      value: { kind: 'mono', text: hex.length > MAX_DATA_LENGTH ? `${hex.slice(0, MAX_DATA_LENGTH)}…` : hex },
    },
  ]
}

const withRows = (
  section: Exclude<TypeSectionProps, { kind: TypeSectionKind.NONE }>,
  lead: QueueTxRow[],
  trail: QueueTxRow[],
): TypeSectionProps => ({ ...section, rows: [...lead, ...section.rows, ...trail] })

export const getReadyDetails = (child: NestedChild): TransactionDetails | undefined =>
  child.state === 'ready' ? child.details : undefined

export const getNestedSecurityIssues = (args: {
  details?: TransactionDetails
  chainId: string
  chain?: Chain
  chains: Chain[]
  untrustedFallbackHandler?: boolean
}): QueueTxSecurityIssue[] => {
  const { details, chainId, chain, chains, untrustedFallbackHandler } = args
  if (!details) {
    return []
  }
  const tx = toTransaction(details)
  const warnings = getDrawerWarnings({ tx, safeAddress: details.safeAddress, chain, chains, expired: false })
  return (
    getSecurityIssues({
      txInfo: tx.txInfo,
      chainId,
      safeAddress: details.safeAddress,
      warnings,
      details,
      untrustedFallbackHandler,
    })
      // The Safe level doesn't flag an untrusted original either, and its rows aren't in Summary
      .filter((issue) => issue.id !== 'untrusted')
      .map(({ row: _row, tag: _tag, ...issue }) => ({
        ...issue,
        id: `nested-${issue.id}`,
        title: `${issue.title} in the original transaction`,
      }))
  )
}

/** The approved transaction's own page, or the child Safe's history for an execution */
export const getNestedTxHref = (args: {
  shortName: string
  childSafe: string
  approvedHash?: string
  spaceId: unknown
}): string => {
  const safe = `${args.shortName}:${args.childSafe}`
  const href = args.approvedHash
    ? `${AppRoutes.transactions.tx}?${new URLSearchParams({ safe, id: args.approvedHash })}`
    : `${AppRoutes.transactions.history}?${new URLSearchParams({ safe })}`
  return withSpaceIdInUrl(href, args.spaceId)
}
