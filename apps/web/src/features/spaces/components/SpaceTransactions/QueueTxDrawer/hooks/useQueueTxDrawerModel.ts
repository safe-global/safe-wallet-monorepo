import { useEffect, useRef } from 'react'
import {
  useTransactionsGetTransactionByIdV1Query,
  type TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxDrawerModel } from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { useSetsUntrustedFallbackHandler } from '@/components/tx/confirmation-views/SettingsChange/UntrustedFallbackHandlerTxAlert'
import useIsExpiredSwap from '@/features/swap/public/hooks/useIsExpiredSwap'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useChains, { useChain } from '@/hooks/useChains'
import { useIsNestedSafeOwner } from '@/hooks/useIsNestedSafeOwner'
import { useSafeDisplayName } from '@/hooks/useSafeDisplayName'
import useSafeInfo from '@/hooks/useSafeInfo'
import useWallet from '@/hooks/wallets/useWallet'
import { useAppSelector } from '@/store'
import { selectPendingTxById } from '@/store/pendingTxsSlice'
import {
  isBridgeOrderTxInfo,
  isMultisigDetailedExecutionInfo,
  isMultisigExecutionInfo,
} from '@/utils/transaction-guards'
import { getNonce, getQueueWarnings, type SignerWallets } from '../../utils'
import type { DrawerTxSource, QueueTxEntry } from '../types'
import { getAlerts, getConflicts, getMissingNonce } from '../utils/conflicts'
import { getSecurityIssues, isSecurityOpen } from '../utils/issues'
import { getTxHeadline } from '../utils/headline'
import { getKnownNestedOwner, getSignatures, getWaitingOn } from '../utils/signatures'
import { getSummaryStatus } from '../utils/status'
import { getSummaryRows } from '../utils/summary'
import { getTechnical } from '../utils/technical'
import { getTypeSection } from '../utils/typeSection'

type ModelArgs = {
  entry: QueueTxEntry
  /** Every transaction of the unfiltered queue, collapsed ones too */
  all: QueueTxEntry[]
  /** The whole, unfiltered queue is loaded, not only its first pages */
  isComplete: boolean
  /** The user's wallets, lowercased */
  signers: SignerWallets
  onOpen: (txId: string) => void
}

/** Refetches the details when the row's summary moves (someone signed, the status changed), not on mount */
const useRefetchOnSummaryChange = (txId: string, summaryKey: string, refetch: () => unknown): void => {
  const last = useRef({ txId, summaryKey })
  useEffect(() => {
    const previous = last.current
    last.current = { txId, summaryKey }
    if (previous.txId === txId && previous.summaryKey !== summaryKey) void refetch()
  }, [txId, summaryKey, refetch])
}

/**
 * The drawer's content for one queued transaction. Renders from the row's summary at once and fills in what only the
 * details have (signers, transaction data, decoded calls) once they arrive. Call inside the transaction's SafeScope.
 */
export const useQueueTxDrawerModel = ({
  entry,
  all,
  isComplete,
  signers,
  onOpen,
}: ModelArgs): { model: QueueTxDrawerModel; details?: TransactionDetails; expired: boolean } => {
  const { chainId, safeAddress, status, nextNonce } = entry
  const tx = entry.item.transaction
  const executionInfo = isMultisigExecutionInfo(tx.executionInfo) ? tx.executionInfo : undefined

  const {
    currentData: details,
    isError,
    isFetching,
    refetch,
  } = useTransactionsGetTransactionByIdV1Query({ chainId, id: tx.id })
  useRefetchOnSummaryChange(tx.id, `${tx.txStatus}:${executionInfo?.confirmationsSubmitted ?? ''}`, refetch)

  const { configs: chains } = useChains()
  const chain = useChain(chainId)
  const { safe } = useSafeInfo()
  const resolveSafeName = useSafeNameResolver()
  const safeDisplayName = useSafeDisplayName(safeAddress, chainId)
  const safeName = safeDisplayName || shortenAddress(safeAddress)
  const expired = useIsExpiredSwap(tx.txInfo)
  const isNestedOwner = useIsNestedSafeOwner()
  const wallet = useWallet()
  const untrustedFallbackHandler = useSetsUntrustedFallbackHandler(details?.txData)
  const isPending = !!useAppSelector((state) => selectPendingTxById(state, tx.id))

  const detailsLoading = !details && !isError
  const detailsError = isError && !details
  const retry = () => void refetch()
  const source: DrawerTxSource = { tx, details, detailsLoading, safeAddress, chainId, chain, chains }
  const native = chain?.nativeCurrency
  const nonce = getNonce(tx)
  const bridgeTo = isBridgeOrderTxInfo(tx.txInfo) ? tx.txInfo.toChain : undefined
  const warnings = getQueueWarnings({
    tx,
    safeAddress,
    checksTokens: !!chain && hasFeature(chain, FEATURES.DEFAULT_TOKENLIST),
    expired,
    unknownNetwork: !!bridgeTo && chains.length > 0 && !chains.some((known) => known.chainId === bridgeTo),
  })
  const resolveName = (address: string) => resolveSafeName(address, chainId) || undefined
  const signatures = getSignatures({
    tx,
    details,
    detailsLoading,
    status,
    wallets: signers,
    resolveName,
    safeName,
    isNestedOwner: getKnownNestedOwner(isNestedOwner, signers, wallet?.address),
  })
  const execution = isMultisigDetailedExecutionInfo(details?.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  const notesEnabled = !!chain && hasFeature(chain, FEATURES.TX_NOTES)
  const author = execution?.proposedByDelegate ?? execution?.proposer
  const isScopeSafe = safe.chainId === chainId && !!safe.address.value
  const safeNonce = isScopeSafe ? safe.nonce : undefined

  const issues = getSecurityIssues({ entry, warnings, details, untrustedFallbackHandler, isPending })
  const model: QueueTxDrawerModel = {
    id: tx.id,
    header: {
      title: getTxHeadline(tx, native),
      safeAddress,
      subtitle: [safeName, chain?.chainName].filter(Boolean).join(' · '),
    },
    alerts: getAlerts({
      warnings,
      missingNonce: getMissingNonce({ entry, all, safeNonce, isComplete }),
    }),
    summary: {
      status: getSummaryStatus({
        status,
        nonce,
        nextNonce,
        missing: Math.max(0, signatures.threshold - signatures.count),
        waitingOn: getWaitingOn(signatures),
      }),
      app: tx.safeAppInfo ? { name: tx.safeAppInfo.name, logoUri: tx.safeAppInfo.logoUri ?? undefined } : undefined,
      rows: getSummaryRows(source, native, safeDisplayName || undefined),
    },
    conflicts: getConflicts({ entry, all, native, onOpen }),
    issues,
    securityOpen: isSecurityOpen(issues),
    note:
      notesEnabled && tx.note
        ? {
            text: tx.note,
            author: author ? resolveName(author.value) || author.name || shortenAddress(author.value) : undefined,
            date: execution ? formatDateTime(execution.submittedAt) : undefined,
          }
        : undefined,
    typeSection: getTypeSection(source, { native, expired, detailsError }),
    technical: getTechnical({
      details,
      isLoading: isFetching,
      isError,
      onRetry: retry,
      chainId,
      safeAddress,
      safeVersion: isScopeSafe ? safe.version : undefined,
    }),
    signatures,
    detailsError: detailsError ? { onRetry: retry } : undefined,
  }

  return { model, details, expired }
}
