import { useEffect, useRef } from 'react'
import {
  useTransactionsGetTransactionByIdV1Query,
  type Transaction,
  type TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxDrawerModel } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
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
import { getNonce, type SignerWallets } from '../../utils'
import type { DrawerTxSource, QueueTxEntry } from '../types'
import { getAlerts, getConflicts } from '../utils/conflicts'
import { getSecurityIssues, isSecurityOpen } from '../utils/issues'
import { getKnownNestedOwner, getSignatures, getWaitingOn } from '../utils/signatures'
import { getSummaryStatus } from '../utils/status'
import { getSummaryRows } from '../utils/summary'
import { getTechnical } from '../utils/technical'
import { getTypeSection } from '../utils/typeSection'
import { usePolicyConfigurations } from './usePolicyConfigurations'
import { withAddressBookNames } from '../utils/addressBookNames'
import {
  getDrawerWarnings,
  getHeader,
  getMultisigExecution,
  getNote,
  getSafeApp,
  getScopeSafeVersion,
  getSummaryKey,
} from '../utils/modelSections'

type ModelArgs = {
  entry: QueueTxEntry
  /** Every transaction of the unfiltered queue, collapsed ones too */
  all: QueueTxEntry[]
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
    if (previous.txId === txId && previous.summaryKey !== summaryKey) {
      void refetch()
    }
  }, [txId, summaryKey, refetch])
}

const useTxDetails = (chainId: string, tx: Transaction) => {
  const {
    currentData: details,
    isError,
    isFetching,
    refetch,
  } = useTransactionsGetTransactionByIdV1Query({ chainId, id: tx.id })
  useRefetchOnSummaryChange(tx.id, getSummaryKey(tx), refetch)
  return { details, isError, isFetching, refetch, isLoading: !details && !isError, hasFailed: isError && !details }
}

/**
 * The drawer's content for one queued transaction. Renders from the row's summary at once and fills in what only the
 * details have (signers, transaction data, decoded calls) once they arrive. Call inside the transaction's SafeScope.
 */
export const useQueueTxDrawerModel = ({
  entry,
  all,
  signers,
  onOpen,
}: ModelArgs): { model: QueueTxDrawerModel; details?: TransactionDetails; expired: boolean } => {
  const { chainId, safeAddress, status, nextNonce } = entry
  const tx = entry.item.transaction
  const {
    details,
    isError,
    isFetching,
    refetch,
    isLoading: detailsLoading,
    hasFailed: detailsError,
  } = useTxDetails(chainId, tx)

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
  const getPolicyConfigurations = usePolicyConfigurations(chainId, safeAddress, details?.txData)

  const retry = () => void refetch()
  const source: DrawerTxSource = { tx, details, detailsLoading, safeAddress, chainId, chain, chains }
  const native = chain?.nativeCurrency
  const warnings = getDrawerWarnings({ tx, safeAddress, chain, chains, expired })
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

  const issues = getSecurityIssues({ entry, warnings, details, untrustedFallbackHandler, isPending })
  const typeSection = withAddressBookNames(
    getTypeSection(source, { native, expired, detailsError, getPolicyConfigurations }),
    resolveName,
  )
  const model: QueueTxDrawerModel = {
    id: tx.id,
    header: getHeader({ tx, native, safeAddress, safeName, chain }),
    alerts: getAlerts({ warnings, typeSection }),
    summary: {
      status: getSummaryStatus({
        status,
        nonce: getNonce(tx),
        nextNonce,
        missing: Math.max(0, signatures.threshold - signatures.count),
        waitingOn: getWaitingOn(signatures),
      }),
      app: getSafeApp(tx),
      rows: getSummaryRows(source, native, safeDisplayName || undefined),
    },
    conflicts: getConflicts({ entry, all, native, onOpen }),
    issues,
    securityOpen: isSecurityOpen(issues),
    note: getNote({ tx, chain, execution: getMultisigExecution(details), resolveName }),
    typeSection,
    technical: getTechnical({
      details,
      isLoading: isFetching,
      isError,
      onRetry: retry,
      chainId,
      safeAddress,
      safeVersion: getScopeSafeVersion(safe, chainId),
    }),
    signatures,
    detailsError: detailsError ? { onRetry: retry } : undefined,
  }

  return { model, details, expired }
}
