import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react'
import QueueTxDrawer, {
  QueueTxDrawerLoadError,
  QueueTxDrawerLoading,
  QueueTxDrawerNotFound,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/QueueTxDrawer'
import type { SectionsMode, SectionsState } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { COPIED_TOOLTIP_MS } from '@/components/common/AuditLog'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { HnQueueAssessmentProvider } from '@/features/hypernative/public/components/HnQueueAssessmentProvider'
import useCopyToClipboard from '@/hooks/useCopyToClipboard'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { useSignerWallets } from '../../../hooks/useSignerWallets'
import { useSpaceQueue, type SpaceQueue } from '../../../hooks/useSpaceQueue'
import { AddToAddressBookProvider } from '../QueueParty/AddToAddressBook'
import { DeleteTxDialogProvider } from '../RowActionsMenu/DeleteTxDialog'
import { buildQueueList } from '../SpaceQueueTable/queueList'
import { useQueueDrawerRows, type QueueDrawerBridge } from '../SpaceQueueTable/queueNavigation'
import UrlSafeTxFlowOpener from '../UrlSafeTxFlowOpener'
import { getNonce } from '../utils'
import ScopedQueueTxDrawerContent from './components/ScopedQueueTxDrawerContent'
import { useQueueTxDrawerKeys } from './hooks/useQueueTxDrawerKeys'
import { getDrawerLink } from './utils/link'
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

type SpaceQueueTxDrawerProps = {
  spaceId: string
  txId?: string
  openTx: (txId: string) => void
  closeTx: () => void
}

const toggledMode = (mode: SectionsMode): SectionsMode => (mode === 'expanded' ? 'collapsed' : 'expanded')

/** Each opening starts from the default sections; stepping keeps the choice */
const useDrawerSections = (open: boolean, spaceId: string) => {
  const [sectionsState, setSectionsState] = useState(DEFAULT_SECTIONS)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setSectionsState(DEFAULT_SECTIONS)
    }
  }
  // Tracks the mode each press asks for: the state lags while a toggle's transition is pending
  const requestedMode = useRef(DEFAULT_SECTIONS.mode)
  useEffect(() => {
    if (open) {
      requestedMode.current = DEFAULT_SECTIONS.mode
    }
  }, [open])
  // A transition: opening every section is a large render, and the button should answer at once
  const onToggleSections = useCallback(() => {
    requestedMode.current = toggledMode(requestedMode.current)
    trackEvent(SPACE_EVENTS.QUEUE_DRAWER_SECTIONS_TOGGLED, { workspace_id: spaceId, mode: requestedMode.current })
    startTransition(() => setSectionsState((prev) => ({ mode: toggledMode(prev.mode), version: prev.version + 1 })))
  }, [spaceId])
  return { sectionsState, onToggleSections }
}

/** The whole queue, kept while closed so the drawer doesn't rebuild the list on every poll */
const useDrawerQueue = (spaceId: string, open: boolean) => {
  // Unfiltered and the same cache entry the page polls: conflicts need the whole queue
  const { queue: liveQueue, isError, refetch } = useSpaceQueue(spaceId)
  const [queue, setQueue] = useState(liveQueue)
  if (open && liveQueue !== queue) {
    setQueue(liveQueue)
  }
  return { queue, isError, refetch }
}

/** The shown transaction's entry, and the entries it is read against */
const useDrawerEntry = (queue: SpaceQueue | undefined, shownId: string | undefined) => {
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

  const { visibleRows, reveal: revealRow } = useQueueDrawerRows()
  const visibleIds = useMemo(() => visibleRows.map((row) => row.item.transaction.id), [visibleRows])

  // A row the table shows that the loaded, unfiltered queue lacks, e.g. past its first pages
  const visibleRow =
    queue && !queueEntry && shownId ? visibleRows.find((row) => row.item.transaction.id === shownId) : undefined
  const fallback = useMemo(() => visibleRow && withoutQueueClaims(visibleRow), [visibleRow])
  const entry = queueEntry ?? fallback
  const all = useMemo(() => (queueEntry || !fallback ? queueList : [fallback]), [queueEntry, fallback, queueList])

  return { signers, entry, all, visibleIds, revealRow }
}

/** Stepping through the transactions the table shows */
const useDrawerNavigation = (
  visibleIds: string[],
  shownId: string | undefined,
  openTx: (txId: string) => void,
  spaceId: string,
) => {
  const { index, count, previousId, nextId } = getNavigation(visibleIds, shownId)
  const stepTo = useCallback(
    (txId: string | undefined, direction: 'previous' | 'next') => {
      if (!txId) {
        return
      }
      trackEvent(SPACE_EVENTS.QUEUE_DRAWER_NAVIGATED, { workspace_id: spaceId, direction })
      openTx(txId)
    },
    [openTx, spaceId],
  )
  const onPrevious = useCallback(() => stepTo(previousId, 'previous'), [stepTo, previousId])
  const onNext = useCallback(() => stepTo(nextId, 'next'), [stepTo, nextId])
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
  return { navigation, onPrevious, onNext }
}

/** Reveals the open transaction's row in the table, once per transaction opened, not on every poll of the queue */
const useRevealEntry = (open: boolean, entry: QueueTxEntry | undefined, revealRow: QueueDrawerBridge['reveal']) => {
  const reveal = useEffectEvent(() => {
    const nonce = entry && getNonce(entry.item.transaction)
    if (!entry || nonce === undefined) {
      return
    }
    const { safeAddress, chainId, status } = entry
    revealRow({ safeAddress, chainId, nonce, status }, entry.item.transaction.id)
  })
  const entryId = open ? entry?.item.transaction.id : undefined
  useEffect(() => {
    if (entryId) {
      reveal()
    }
  }, [entryId])
}

/** What the drawer shows when there's no transaction to show */
const QueueTxDrawerFallback = ({
  hasQueue,
  isError,
  onRetry,
}: {
  hasQueue: boolean
  isError: boolean
  onRetry: () => void
}): ReactElement => {
  if (hasQueue) {
    return <QueueTxDrawerNotFound />
  }
  if (isError) {
    return <QueueTxDrawerLoadError onRetry={onRetry} />
  }
  return <QueueTxDrawerLoading />
}

/** The open transaction of the Workspace queue, from the `tx` query param */
const SpaceQueueTxDrawer = ({ spaceId, txId, openTx, closeTx }: SpaceQueueTxDrawerProps): ReactElement => {
  const open = !!txId
  // Kept while the drawer slides out, so it doesn't empty as it closes
  const [shownId, setShownId] = useState(txId)
  if (txId && txId !== shownId) {
    setShownId(txId)
  }

  const { sectionsState, onToggleSections } = useDrawerSections(open, spaceId)
  const { queue, isError, refetch } = useDrawerQueue(spaceId, open)
  const { signers, entry, all, visibleIds, revealRow } = useDrawerEntry(queue, shownId)
  const { navigation, onPrevious, onNext } = useDrawerNavigation(visibleIds, shownId, openTx, spaceId)
  useQueueTxDrawerKeys(open, { onPrevious, onNext, onToggleSections })

  const { copied, copy } = useCopyToClipboard(COPIED_TOOLTIP_MS)
  const onCopyLink = useCallback(() => {
    if (!shownId) {
      return
    }
    trackEvent(SPACE_EVENTS.QUEUE_DRAWER_LINK_COPIED, { workspace_id: spaceId })
    copy(getDrawerLink(window.location.href, shownId))
  }, [copy, shownId, spaceId])

  useRevealEntry(open, entry, revealRow)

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
      ) : (
        <QueueTxDrawerFallback hasQueue={!!queue} isError={isError} onRetry={refetch} />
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
