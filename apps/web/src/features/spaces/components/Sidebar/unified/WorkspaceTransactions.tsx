import { useCallback, useState, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import SpaceTransactionHistory from '../../SpaceTransactions/SpaceTransactionHistory'
import { getSafeSwitcherDetails, MOCK_SPACE_ID, type MockSafe } from './fixtures'
import { PAGE_MAIN_CLASS, usd } from './HomePages'
import { HypernativeStatus } from './HypernativeStatus'
import { getQueuedForSafe, QueuePage } from './queue/QueuePage'
import { isSafeInPage } from './scenario'
import { PageTabs } from './PageTabs'
import { FreeTransactionsPage } from './FreePages'
import { getShellLink, isFreeView, SHELL_PAGES } from './shellPages'
import { COLUMN_SPLIT, Stat, StatCard } from './StatCard'
import type { Shell } from './useShell'

type TransactionsTab = 'pending' | 'history'

// Made up: 30 days of executed transactions, across the Workspace or for one Safe.
const EXECUTED = {
  workspace: { count: 38, out: 4_100_000, in: 1_900_000 },
  safe: { count: 9, out: 380_000, in: 420_000 },
}

/** What's pending, what waits on you, what would go out, and what executed: the same card height as Assets and Treasury. */
const TransactionsCard = ({ safes, isOneSafe }: { safes: MockSafe[]; isOneSafe: boolean }): ReactElement => {
  const queued = safes.map((safe) => ({ safe, ...getQueuedForSafe(safe.name) }))
  const pending = queued.reduce((sum, q) => sum + q.count, 0)
  const withPending = queued.filter((q) => q.count > 0).length
  const outflow = queued.reduce((sum, q) => sum + q.outflow, 0)
  const toSign = safes.reduce((sum, safe) => sum + getSafeSwitcherDetails(safe, false).pending, 0)
  const executed = isOneSafe ? EXECUTED.safe : EXECUTED.workspace
  return (
    <StatCard>
      <Stat
        label="Pending"
        value={pending}
        caption={isOneSafe ? 'In this Safe' : `In ${withPending} of ${safes.length} Safes`}
        testId="unified-transactions-pending"
      />
      <Stat
        label="Waiting on you"
        value={toSign}
        caption={toSign ? 'Oldest has waited 2 days' : 'Nothing to sign'}
        className={COLUMN_SPLIT[1]}
        testId="unified-transactions-to-sign"
      />
      <Stat
        label="Going out"
        value={usd(outflow)}
        caption="If everything pending executes"
        className={COLUMN_SPLIT[2]}
        testId="unified-transactions-outflow"
      />
      <Stat
        label="Executed, 30 days"
        value={executed.count}
        caption={`${usd(executed.out)} out, ${usd(executed.in)} in`}
        className={COLUMN_SPLIT[3]}
        testId="unified-transactions-executed"
      />
    </StatCard>
  )
}

const TABS: { value: TransactionsTab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'history', label: 'History' },
]

/**
 * Pending is the queue design prototype's page, for every Safe at the Workspace level and filtered to the open Safe
 * inside one. Clearing that Safe filter goes back to the Workspace's page. History is the shipped page.
 */
const FullTransactions = ({ shell }: { shell: Shell }): ReactElement => {
  const router = useRouter()
  const urlTab: TransactionsTab = router.query.tab === 'history' ? 'history' : 'pending'
  const [pickedTab, setTab] = useState<TransactionsTab>(urlTab)
  // The Safe header above names the Safe and switches Transactions and History, so the page drops its own.
  const hasSafeHeader = !!shell.safe && isSafeInPage(shell.scenario)
  const tab = hasSafeHeader ? urlTab : pickedTab

  const openAllSafes = useCallback(() => {
    const link = getShellLink('transactions', { ...shell.context, safe: undefined })
    if (link.kind !== 'pickSafe') void router.push(link.href)
  }, [router, shell.context])

  return (
    <main className={cn(PAGE_MAIN_CLASS, css.txPage)} data-testid="unified-workspace-transactions">
      {!hasSafeHeader && (
        <header className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Transactions</h1>
            {tab === 'pending' && <HypernativeStatus />}
          </div>
          <PageTabs label="Transactions" tabs={TABS} value={tab} onChange={setTab} />
        </header>
      )}
      <TransactionsCard
        safes={shell.safe && shell.pickedSafe ? [shell.pickedSafe] : shell.workspace.safes}
        isOneSafe={!!shell.safe}
      />
      {tab === 'pending' ? (
        <QueuePage
          key={shell.safe ?? 'all'}
          safeName={shell.safe ? shell.pickedSafe?.name : undefined}
          onSafeFilterCleared={shell.safe && !hasSafeHeader ? openAllSafes : undefined}
          inSafe={hasSafeHeader}
        />
      ) : (
        <SpaceTransactionHistory spaceId={MOCK_SPACE_ID} />
      )}
    </main>
  )
}

/** Below Starter the Workspace's Transactions is its Free version; inside a Safe it's that Safe's queue on every plan. */
export const WorkspaceTransactions = ({ shell }: { shell: Shell }): ReactElement =>
  !shell.safe && isFreeView(SHELL_PAGES.transactions, shell.context) ? (
    <FreeTransactionsPage shell={shell} />
  ) : (
    <FullTransactions shell={shell} />
  )
