import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from 'react'
import QueueTxDrawer, {
  QueueTxDrawerLoadError,
  QueueTxDrawerLoading,
  QueueTxDrawerNotFound,
  type SectionsState,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import { COPIED_TOOLTIP_MS } from '@/components/common/AuditLog'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { HnQueueAssessmentProvider } from '@/features/hypernative/public/components/HnQueueAssessmentProvider'
import useCopyToClipboard from '@/hooks/useCopyToClipboard'
import { useSignerWallets } from '../../../hooks/useSignerWallets'
import { useSpaceQueue } from '../../../hooks/useSpaceQueue'
import { AddToAddressBookProvider } from '../QueueParty/AddToAddressBook'
import { DeleteTxDialogProvider } from '../RowActionsMenu/DeleteTxDialog'
import { buildQueueList } from '../SpaceQueueTable/queueList'
import type { QueueDrawerBridge } from '../SpaceQueueTable/queueNavigation'
import UrlSafeTxFlowOpener from '../UrlSafeTxFlowOpener'
import { getNonce } from '../utils'
import ScopedQueueTxDrawerContent from './components/ScopedQueueTxDrawerContent'
import { useQueueTxDrawerKeys } from './hooks/useQueueTxDrawerKeys'
import { TX_QUERY_PARAM } from './hooks/useQueueTxDrawerUrl'
import type { QueueTxEntry } from './types'
import { getNavigation, isTxEntry } from './utils/navigation'

const NONE: ReadonlySet<string> = new Set()
const DEFAULT_SECTIONS: SectionsState = { mode: 'default', version: 0 }

/** A row of the filtered table without what it worked out from the filtered queue: waits on, conflicts */
const withoutQueueClaims = (row: QueueTxEntry): QueueTxEntry => ({
  ...row,
  nextNonce: undefined,
  nextStatus: undefined,
  conflict: undefined,
})

/** The page's address with only the open transaction: a flow's `safe` and `chain` don't belong in a shared link */
export const getDrawerLink = (href: string, txId: string): string => {
  const url = new URL(href)
  url.searchParams.delete('safe')
  url.searchParams.delete('chain')
  url.searchParams.set(TX_QUERY_PARAM, txId)
  return url.toString()
}

type SpaceQueueTxDrawerProps = {
  spaceId: string
  txId?: string
  openTx: (txId: string) => void
  closeTx: () => void
  bridge: QueueDrawerBridge
}

/** The open transaction of the Workspace queue, from the `tx` query param */
const SpaceQueueTxDrawer = ({ spaceId, txId, openTx, closeTx, bridge }: SpaceQueueTxDrawerProps): ReactElement => {
  const open = !!txId
  // Kept while the drawer slides out, so it doesn't empty as it closes
  const [shownId, setShownId] = useState(txId)
  if (txId && txId !== shownId) setShownId(txId)

  // Each opening starts from the default sections; stepping keeps the choice
  const [sectionsState, setSectionsState] = useState(DEFAULT_SECTIONS)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSectionsState(DEFAULT_SECTIONS)
  }
  // A transition: opening every section is a large render, and the button should answer at once
  const onToggleSections = useCallback(
    () =>
      startTransition(() =>
        setSectionsState((prev) => ({
          mode: prev.mode === 'expanded' ? 'collapsed' : 'expanded',
          version: prev.version + 1,
        })),
      ),
    [],
  )

  // Unfiltered and the same cache entry the page polls: conflicts and missing nonces need the whole queue
  const { queue: liveQueue, isError, refetch } = useSpaceQueue(spaceId)
  // Kept while closed, so the drawer doesn't rebuild the list on every poll
  const [queue, setQueue] = useState(liveQueue)
  if (open && liveQueue !== queue) setQueue(liveQueue)
  const signers = useSignerWallets()
  const sections = queue?.sections
  const queueList = useMemo(
    () =>
      sections
        ? buildQueueList({ sections, collapsedSafes: NONE, collapsedChains: NONE, signers }).filter(isTxEntry)
        : [],
    [sections, signers],
  )
  const queueEntry = shownId ? queueList.find((candidate) => candidate.item.transaction.id === shownId) : undefined

  const visibleRows = useSyncExternalStore(bridge.subscribeVisible, bridge.getVisible, bridge.getVisible)
  const visibleIds = useMemo(() => visibleRows.map((row) => row.item.transaction.id), [visibleRows])

  // A row the table shows that the loaded, unfiltered queue lacks, e.g. past its first pages
  const visibleRow =
    queue && !queueEntry && shownId ? visibleRows.find((row) => row.item.transaction.id === shownId) : undefined
  const fallback = useMemo(() => visibleRow && withoutQueueClaims(visibleRow), [visibleRow])
  const entry = queueEntry ?? fallback
  const all = useMemo(() => (queueEntry || !fallback ? queueList : [fallback]), [queueEntry, fallback, queueList])
  // Only the unfiltered queue can tell a missing nonce
  const isComplete = !!queueEntry && (queue?.isComplete ?? false)

  const { index, count, previousId, nextId } = getNavigation(visibleIds, shownId)
  const onPrevious = useCallback(() => previousId && openTx(previousId), [previousId, openTx])
  const onNext = useCallback(() => nextId && openTx(nextId), [nextId, openTx])
  const navigation = useMemo(
    () => ({
      onPrevious,
      onNext,
      hasPrevious: !!previousId,
      hasNext: !!nextId,
      position: index >= 0 ? `${index + 1} of ${count}` : undefined,
    }),
    [onPrevious, onNext, previousId, nextId, index, count],
  )
  useQueueTxDrawerKeys(open, { onPrevious, onNext, onToggleSections })

  const { copied, copy } = useCopyToClipboard(COPIED_TOOLTIP_MS)
  const onCopyLink = useCallback(() => shownId && copy(getDrawerLink(window.location.href, shownId)), [copy, shownId])

  // Once per transaction opened, not on every poll of the queue
  const reveal = useEffectEvent(() => {
    const nonce = entry && getNonce(entry.item.transaction)
    if (!entry || nonce === undefined) return
    const { safeAddress, chainId, status } = entry
    bridge.reveal({ safeAddress, chainId, nonce, status }, entry.item.transaction.id)
  })
  const entryId = open ? entry?.item.transaction.id : undefined
  useEffect(() => {
    if (entryId) reveal()
  }, [entryId])

  const nonce = entry && getNonce(entry.item.transaction)
  return (
    <QueueTxDrawer
      open={open}
      onClose={closeTx}
      ariaLabel={nonce !== undefined ? `Transaction #${nonce}` : 'Transaction details'}
    >
      {entry ? (
        // Keyed by Safe and chain: the scope loads that Safe once, and stepping within it keeps it.
        // HnQueueAssessmentProvider reads the scope's Safe, so it can't sit above the scope.
        <SafeScopeProvider
          key={entry.scopeKey}
          initial={{ chainId: entry.chainId, safeAddress: entry.safeAddress }}
          armsSdkGuard={false}
        >
          <HnQueueAssessmentProvider>
            {/* Keyed by transaction, so the simulation and any run in flight stay with theirs */}
            <ScopedQueueTxDrawerContent
              key={entry.item.transaction.id}
              entry={entry}
              all={all}
              isComplete={isComplete}
              signers={signers}
              onOpen={openTx}
              navigation={navigation}
              sections={sectionsState}
              onToggleSections={onToggleSections}
              linkCopied={copied}
              onCopyLink={onCopyLink}
            />
          </HnQueueAssessmentProvider>
        </SafeScopeProvider>
      ) : queue ? (
        <QueueTxDrawerNotFound />
      ) : isError ? (
        <QueueTxDrawerLoadError onRetry={refetch} />
      ) : (
        <QueueTxDrawerLoading />
      )}
    </QueueTxDrawer>
  )
}

/** The drawer with the providers its actions need: flows, the address book and delete dialogs */
const SpaceQueueTxDrawerWithProviders = (props: SpaceQueueTxDrawerProps): ReactElement => (
  // A flow opens in a modal of its own, so the drawer gets out of its way
  <UrlSafeTxFlowOpener onFlowOpen={props.closeTx}>
    <AddToAddressBookProvider>
      <DeleteTxDialogProvider>
        <SpaceQueueTxDrawer {...props} />
      </DeleteTxDialogProvider>
    </AddToAddressBookProvider>
  </UrlSafeTxFlowOpener>
)

export default memo(SpaceQueueTxDrawerWithProviders)
