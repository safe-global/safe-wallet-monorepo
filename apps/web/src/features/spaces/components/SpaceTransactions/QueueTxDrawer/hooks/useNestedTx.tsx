import { useMemo, type ReactElement } from 'react'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import {
  useTransactionsGetTransactionByIdV1Query,
  type Transaction,
  type TransactionData,
  type TransactionDetails,
  type TransactionPreview,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { NestedTxSlot } from '@safe-global/views/features/spaces/components/QueueTxDrawer/components/NestedTxSection/NestedTxSection'
import type { QueueTxSecurityIssue } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import Track from '@/components/common/Track'
import { extractTransactionData } from '@/components/transactions/TxDetails/TxData/NestedTransaction/ExecTransaction'
import { useSignedHash } from '@/components/transactions/TxDetails/TxData/NestedTransaction/useSignedHash'
import { useSetsUntrustedFallbackHandler } from '@/components/tx/confirmation-views/SettingsChange/UntrustedFallbackHandlerTxAlert'
import useTxPreview from '@/components/tx/confirmation-views/useTxPreview'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useChains, { useChain } from '@/hooks/useChains'
import { MODALS_EVENTS } from '@/services/analytics/events/modals'
import { isExecTxData, isNestedConfirmationTxInfo, isOnChainConfirmationTxData } from '@/utils/transaction-guards'
import {
  getNestedSecurityIssues,
  getNestedTx,
  getNestedTxHref,
  getReadyDetails,
  type NestedChild,
} from '../utils/nested'

const LOADING: NestedChild = { state: 'loading' }
const ERROR: NestedChild = { state: 'error' }

const toChild = (details: TransactionDetails | undefined, failed: boolean): NestedChild =>
  details ? { state: 'ready', details } : failed ? ERROR : LOADING

/** A preview carries no id or status: the execution runs it on the child Safe, so it is awaiting execution */
const previewDetails = (preview: TransactionPreview, childSafe: string): TransactionDetails => ({
  txInfo: preview.txInfo,
  txData: preview.txData,
  txId: '',
  safeAddress: childSafe,
  txStatus: 'AWAITING_EXECUTION',
})

const useApprovedChild = (chainId: string, txData?: TransactionData | null) => {
  const approvedHash = useSignedHash(txData)
  const { currentData, isError } = useTransactionsGetTransactionByIdV1Query(
    { chainId, id: approvedHash ?? '' },
    { skip: !approvedHash },
  )
  return { approvedHash, child: approvedHash ? toChild(currentData, isError) : ERROR }
}

const useExecutedChild = (txData?: TransactionData | null): NestedChild => {
  const childSafe = txData?.to.value ?? ''
  const executed = useMemo(
    () => (isExecTxData(txData) && txData?.hexData ? extractTransactionData(txData.hexData) : undefined),
    [txData],
  )
  const [preview, error] = useTxPreview(
    executed && {
      operation: Number(executed.data.operation),
      data: executed.data.data,
      to: executed.data.to,
      value: executed.data.value.toString(),
    },
    childSafe,
  )
  if (!executed) {
    return ERROR
  }
  return toChild(preview && previewDetails(preview, childSafe), !!error)
}

type NestedKind = 'none' | 'loading' | 'approval' | 'execution'

const getNestedKind = (
  tx: Transaction,
  details: TransactionDetails | undefined,
  detailsFailed: boolean,
): NestedKind => {
  if (!isNestedConfirmationTxInfo(tx.txInfo) || detailsFailed) {
    return 'none'
  }
  if (!details) {
    return 'loading'
  }
  if (isOnChainConfirmationTxData(details.txData)) {
    return 'approval'
  }
  return isExecTxData(details.txData) ? 'execution' : 'none'
}

const OpenLink = ({ href, label }: { href: string; label: string }): ReactElement => (
  <Track {...MODALS_EVENTS.OPEN_NESTED_TX}>
    <ExternalLink href={href} className="text-sm font-medium">
      {label}
    </ExternalLink>
  </Track>
)

const getOpenLink = (args: {
  chain?: Chain
  txData?: TransactionData | null
  approvedHash?: string
  spaceId: unknown
}): ReactElement | undefined => {
  const { chain, txData, approvedHash, spaceId } = args
  const childSafe = txData?.to.value
  if (!chain || !childSafe) {
    return undefined
  }
  const href = getNestedTxHref({ shortName: chain.shortName, childSafe, approvedHash, spaceId })
  return <OpenLink href={href} label={approvedHash ? 'Open' : 'Open Safe'} />
}

type NestedTx = {
  slot?: NestedTxSlot
  /** The original transaction's findings, for the parent's Security section */
  issues: QueueTxSecurityIssue[]
}

const NONE: NestedTx = { issues: [] }

/** The original transaction of a nested Safe approval or execution. Call inside the transaction's SafeScope. */
export const useNestedTx = (args: {
  tx: Transaction
  details?: TransactionDetails
  detailsFailed: boolean
  chainId: string
  spaceId: unknown
}): NestedTx => {
  const { tx, details, detailsFailed, chainId, spaceId } = args
  const txData = details?.txData
  const kind = getNestedKind(tx, details, detailsFailed)
  const approved = useApprovedChild(chainId, txData)
  const executed = useExecutedChild(txData)
  const child = kind === 'approval' ? approved.child : executed
  const childDetails = getReadyDetails(child)
  const untrustedFallbackHandler = useSetsUntrustedFallbackHandler(childDetails?.txData)
  const { configs: chains } = useChains()
  const chain = useChain(chainId)
  const resolveSafeName = useSafeNameResolver()

  if (kind === 'none') {
    return NONE
  }
  if (kind === 'loading') {
    return { slot: { nested: { state: 'loading' } }, issues: [] }
  }
  const nested = getNestedTx(child, {
    chainId,
    chain,
    chains,
    native: chain?.nativeCurrency,
    resolveName: (address) => resolveSafeName(address, chainId) || undefined,
  })
  // An execution's call data holds no approved hash, so it links to the child Safe
  const openLink = getOpenLink({ chain, txData, approvedHash: approved.approvedHash, spaceId })
  const issues = getNestedSecurityIssues({ details: childDetails, chainId, chain, chains, untrustedFallbackHandler })
  return { slot: { nested, openLink }, issues }
}
