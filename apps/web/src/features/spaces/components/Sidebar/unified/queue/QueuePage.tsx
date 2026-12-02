import { useEffect, useRef, useState, type ReactElement } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@safe-global/views/components/ui/empty'
import { useIsMobile } from '@safe-global/views/hooks/use-mobile'
import { useElementWidth } from './hooks/useElementWidth'
import { getScenarioAccounts, getTransactionLabel } from './services/model'
import { applyPreviewAction, createPreviewQueue, proposePreviewAlternative, type PreviewAction } from './services/queue'
import type { MenuAction } from './services/actions'
import { GROUP_SORT, groupQueue, loadDisplay, orderQueue, saveDisplay, type QueueDisplay } from './services/order'
import type { Account, Persona, Proposal } from './types'
import type { ShellHref } from '../shellPages'
import { useQueueFilters } from './components/QueueFilters/useQueueFilters'
import { AppliedFilters, QueueToolbar } from './components/QueueFilters/QueueFilters'
import { QueueGroupedTable, QueueOrderedTable } from './components/QueueTable/QueueGroupedTable'
import { DisplayMenu } from './components/QueueTable/DisplayMenu'
import { buildSections, rankAccounts } from './components/QueueTable/sections'
import type { Replacement, SectionsMode } from './components/ReviewDrawer/ReviewDrawer'
import { StepsReviewDrawer } from './components/ReviewDrawer/steps/StepsReviewDrawer'

const SCENARIO = '10-safes'
const PERSONA: Persona = 'owner'

/** The queue's Safe that shares the shell Safe's name, exact first, then by prefix ("Reserve" for "Reserve Ethereum"). */
const findAccountIds = (accounts: Account[], safeName: string | undefined): string[] | undefined => {
  if (!safeName) return undefined
  const name = safeName.toLowerCase()
  const label = (account: Account) => (account.safeName ?? account.name).toLowerCase()
  const exact = accounts.filter((account) => label(account) === name)
  const matches = exact.length ? exact : accounts.filter((account) => label(account).startsWith(`${name} `))
  return matches.length ? matches.map((account) => account.id) : ['none']
}

/** What Needs you lists for a Safe on first load: how many, and the dollars they move. */
export const getQueuedForSafe = (safeName: string | undefined): { count: number; outflow: number } => {
  const ids = findAccountIds(getScenarioAccounts(SCENARIO), safeName)
  const items = createPreviewQueue(SCENARIO).items.filter((tx) => !ids || ids.includes(tx.account))
  const outflow = items.reduce((sum, tx) => sum + (Number(tx.fiat?.replace(/[^\d.]/g, '')) || 0), 0)
  return { count: items.length, outflow }
}

/** The queue as one section of a page: a title, the first few rows and a way to the rest. */
export type QueueSectionMode = {
  title: string
  limit: number
  /** Where the rest lives. Without it, See all opens the rest in place. */
  seeAll?: ShellHref
}

/**
 * The pending queue from the queue design prototype at M2: its table, filters and review drawer, on that
 * prototype's fixtures. Scenarios, personas, bulk execute and recovery stay in that prototype.
 */
export const QueuePage = ({
  safeName,
  onSafeFilterCleared,
  asSection,
  inSafe,
}: {
  safeName?: string
  onSafeFilterCleared?: () => void
  asSection?: QueueSectionMode
  /** Under the Safe header: the Safe filter stays put and out of sight, and the toolbar is compact. */
  inSafe?: boolean
}): ReactElement => {
  const isMobile = useIsMobile()
  const [mainRef, contentWidth] = useElementWidth<HTMLDivElement>()
  const isWide = contentWidth >= 1050
  const [display, setDisplay] = useState<QueueDisplay>(() => (asSection ? { groupBy: 'none' } : loadDisplay()))
  const [isExpanded, setIsExpanded] = useState(false)
  const safeView = display.groupBy === 'safe'
  const changeDisplay = (next: QueueDisplay) => {
    setDisplay(next)
    saveDisplay(next)
  }

  const [queue, setQueue] = useState(() => createPreviewQueue(SCENARIO))
  const items = queue.items
  const accounts = getScenarioAccounts(SCENARIO).map((account) => ({
    ...account,
    nextNonce: queue.nextNonces[account.id],
  }))
  const filters = useQueueFilters(items, accounts, PERSONA, { accounts: findAccountIds(accounts, safeName) })
  // Inside a Safe its filter is the page itself: no pill for it, and clearing leaves it alone.
  const otherFilters = filters.applied.filter((pill) => pill.section !== 'accounts')
  const shownFilters = inSafe
    ? {
        ...filters,
        applied: otherFilters,
        reset: () => {
          otherFilters.forEach((pill) => pill.clear())
          filters.setSearch('')
        },
      }
    : filters

  const hadSafeFilter = useRef(filters.accountFilter.length > 0)
  useEffect(() => {
    if (hadSafeFilter.current && filters.accountFilter.length === 0) onSafeFilterCleared?.()
    hadSafeFilter.current = filters.accountFilter.length > 0
  }, [filters.accountFilter, onSafeFilterCleared])

  const [feedback, setFeedback] = useState('')
  const [collapsedSections, setCollapsedSections] = useState<string[]>([])
  const [replaceHover, setReplaceHover] = useState<string | null>(null)
  const [review, setReview] = useState<Proposal | null>(null)
  const [reviewSections, setReviewSections] = useState<string[]>([])
  const [signersOpen, setSignersOpen] = useState(true)
  const [showTechnical, setShowTechnical] = useState(false)
  const [sectionsMode, setSectionsMode] = useState<SectionsMode>('default')
  const [sectionsVersion, setSectionsVersion] = useState(0)
  const [reject, setReject] = useState(false)
  const [pendingAction, setPendingAction] = useState<PreviewAction | null>(null)
  const [replacement, setReplacement] = useState<Replacement | null>(null)

  const toggleAllSections = () => {
    const next = sectionsMode === 'expanded' ? 'collapsed' : 'expanded'
    setSectionsMode(next)
    setSectionsVersion(sectionsVersion + 1)
    setShowTechnical(next === 'expanded')
    setSignersOpen(next === 'expanded')
  }

  const reviewTx = (tx: Proposal, keepLayout = false) => {
    setReject(false)
    setPendingAction(null)
    setReplacement(null)
    if (!keepLayout) {
      setReviewSections([])
      setSignersOpen(true)
      setSectionsMode('default')
      setShowTechnical(false)
    }
    setFeedback('')
    setReview(tx)
  }

  const startFlow = (tx: Proposal, flow: PreviewAction) => {
    reviewTx(tx)
    setPendingAction(flow)
  }

  const runMenuAction = (tx: Proposal, action: MenuAction) => {
    if (action === 'replace' || action === 'reject') {
      reviewTx(tx)
      setReject(true)
      setReviewSections(['cancel'])
      setReplacement(action === 'replace' ? { recipient: tx.recipient, amount: tx.amount } : null)
      return
    }
    setFeedback(`${getTransactionLabel(tx)}: this action is in the queue prototype.`)
  }

  const performAction = (action: PreviewAction, target = review) => {
    if (!target) return
    const signed = action === 'execute' ? queue : applyPreviewAction(queue, target.id, PERSONA, 'sign')
    const updated = action === 'sign' ? signed : applyPreviewAction(signed, target.id, PERSONA, 'execute')
    setPendingAction(null)
    setQueue(updated)
    if (action === 'sign') {
      setReview(updated.items.find((item) => item.id === target.id) ?? null)
      setFeedback('Signature added in this preview.')
      return
    }
    setReview(null)
    setFeedback(`${getTransactionLabel(target)} executed in this preview.`)
  }

  const proposeAlternative = (kind: 'cancellation' | 'replacement') => {
    if (!review) return
    const result = proposePreviewAlternative(queue, review.id, PERSONA, kind, replacement ?? undefined)
    if (!result.proposal) return
    setQueue(result.queue)
    reviewTx(result.proposal)
  }

  const filtering = filters.applied.length > 0 || filters.search.length > 0
  const safeOrder = rankAccounts(accounts, items, PERSONA).map((account) => account.id)
  const orderedAccounts = safeOrder.flatMap((id) => accounts.filter((account) => account.id === id))
  const sections = buildSections({
    visible: filters.visible,
    accounts,
    accountFilter: filters.accountFilter,
    persona: PERSONA,
    order: safeOrder,
  }).filter((section) => !filtering || section.items.length > 0)
  const isCollapsed = (id: string) => collapsedSections.includes(id)
  const toggleSection = (id: string) =>
    setCollapsedSections((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]))
  const allCollapsed = sections.length > 0 && sections.every((section) => isCollapsed(section.id))
  const toggleAll = () => setCollapsedSections(allCollapsed ? [] : sections.map((section) => section.id))
  const groupBy = display.groupBy === 'safe' || display.groupBy === 'none' ? 'status' : display.groupBy
  const orderedGroups = safeView
    ? []
    : groupQueue(
        orderQueue(filters.visible, { sort: GROUP_SORT[display.groupBy], accounts: orderedAccounts }).slice(
          0,
          asSection && !isExpanded ? asSection.limit : undefined,
        ),
        groupBy,
        PERSONA,
      )
  const reviewOrder = safeView
    ? sections.filter((section) => !isCollapsed(section.id)).flatMap((section) => section.items)
    : orderedGroups.flatMap((group) => group.rows)
  const reviewIndex = review ? reviewOrder.findIndex((tx) => tx.id === review.id) : -1
  const stepReview = (offset: number) => {
    const next = reviewIndex >= 0 ? reviewOrder[reviewIndex + offset] : undefined
    if (next) reviewTx(next, true)
  }

  const sectionProps = {
    milestone: 2 as const,
    items,
    persona: PERSONA,
    isWide,
    onBulkExecute: () => undefined,
    reviewId: review?.id,
    bulkHover: [],
    replaceHover,
    onReplaceHover: setReplaceHover,
    onReview: reviewTx,
    onGoTo: reviewTx,
    onStartFlow: startFlow,
    onMenuAction: runMenuAction,
    safeTable: safeView,
    partyTags: true,
    compact: isMobile,
  }

  return (
    <div ref={mainRef} className="flex min-w-0 flex-col">
      {feedback && !review && (
        <p role="status" className="mb-4 text-sm">
          {feedback}
        </p>
      )}
      <section aria-label="Queue">
        {asSection ? (
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              {asSection.title}
              <span className="text-xs font-normal text-muted-foreground">{filters.visible.length}</span>
            </h2>
            {filters.visible.length > asSection.limit &&
              (asSection.seeAll ? (
                <Link href={asSection.seeAll} className="text-xs text-muted-foreground hover:underline">
                  See all {filters.visible.length}
                </Link>
              ) : (
                <button
                  type="button"
                  className="cursor-pointer text-xs text-muted-foreground hover:underline"
                  onClick={() => setIsExpanded(!isExpanded)}
                >
                  {isExpanded ? 'Show fewer' : `See all ${filters.visible.length}`}
                </button>
              ))}
          </div>
        ) : (
          <>
            <QueueToolbar
              filters={shownFilters}
              accounts={orderedAccounts}
              status={<DisplayMenu display={display} onChange={changeDisplay} compact={inSafe} />}
              compact={inSafe}
            />
            <AppliedFilters filters={shownFilters} />
          </>
        )}
        {asSection && !filters.visible.length && (
          <p className="rounded-xl border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
            Nothing is waiting on this Safe.
          </p>
        )}
        {!asSection && !filters.visible.length && (
          <Empty className="rounded-2xl border border-border bg-card">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Check />
              </EmptyMedia>
              <EmptyTitle>
                <h2>{items.length ? 'No proposals match these filters' : 'Nothing pending'}</h2>
              </EmptyTitle>
              <EmptyDescription>
                {items.length
                  ? 'Try another Safe or clear your filters.'
                  : 'New proposals will appear here for your team to review.'}
              </EmptyDescription>
            </EmptyHeader>
            {items.length > 0 && (
              <EmptyContent>
                <Button variant="outline" onClick={shownFilters.reset}>
                  Clear filters
                </Button>
              </EmptyContent>
            )}
          </Empty>
        )}
        {!safeView && filters.visible.length > 0 && (
          <QueueOrderedTable
            groups={orderedGroups}
            groupBy={groupBy}
            plain={display.groupBy === 'none'}
            {...sectionProps}
          />
        )}
        {safeView && filters.visible.length > 0 && (
          <QueueGroupedTable
            sections={sections}
            isCollapsed={isCollapsed}
            onToggle={toggleSection}
            getSafeBatch={() => undefined}
            collapse={{ allCollapsed, onToggle: toggleAll, count: sections.length }}
            {...sectionProps}
          />
        )}
      </section>
      <StepsReviewDrawer
        review={review}
        items={items}
        persona={PERSONA}
        isMobile={isMobile}
        position={{ index: reviewIndex, count: reviewOrder.length }}
        layout={{
          sections: reviewSections,
          setSections: setReviewSections,
          signersOpen,
          setSignersOpen,
          reject,
          setReject,
          pendingAction,
          setPendingAction,
          replacement,
          setReplacement,
          sectionsMode,
          sectionsVersion,
          toggleAllSections,
        }}
        feedback={feedback}
        onStep={stepReview}
        onClose={() => setReview(null)}
        onReview={reviewTx}
        onAction={performAction}
        onProposeAlternative={proposeAlternative}
        onMenuAction={runMenuAction}
        showTechnical={showTechnical}
        onToggleTechnical={() => setShowTechnical(!showTechnical)}
      />
    </div>
  )
}
