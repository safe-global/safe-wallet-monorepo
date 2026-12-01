import { useCallback, useState, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import SpaceTransactionHistory from '../../SpaceTransactions/SpaceTransactionHistory'
import { MOCK_SPACE_ID } from './fixtures'
import { PAGE_MAIN_CLASS } from './HomePages'
import { HypernativeStatus, QueuePage } from './queue/QueuePage'
import { isSafeInPage } from './scenario'
import { getShellLink } from './shellPages'
import type { Shell } from './useShell'

type TransactionsTab = 'pending' | 'history'

const TABS: { value: TransactionsTab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'history', label: 'History' },
]

/**
 * Pending is the queue design prototype's page, for every Safe at the Workspace level and filtered to the open Safe
 * inside one. Clearing that Safe filter goes back to the Workspace's page. History is the shipped page.
 */
export const WorkspaceTransactions = ({ shell }: { shell: Shell }): ReactElement => {
  const router = useRouter()
  const urlTab: TransactionsTab = router.query.tab === 'history' ? 'history' : 'pending'
  const [pickedTab, setTab] = useState<TransactionsTab>(urlTab)
  // The Safe header above names the Safe and switches Transactions and Activity, so the page drops its own.
  const hasSafeHeader = !!shell.safe && isSafeInPage(shell.scenario)
  const tab = hasSafeHeader ? urlTab : pickedTab

  const openAllSafes = useCallback(() => {
    const link = getShellLink('transactions', { ...shell.context, safe: undefined })
    if (link.kind !== 'pickSafe') void router.push(link.href)
  }, [router, shell.context])

  return (
    <main className={cn(PAGE_MAIN_CLASS, css.txPage)} data-testid="unified-workspace-transactions">
      {hasSafeHeader ? (
        tab === 'pending' && (
          <div className="-mb-4 flex justify-end">
            <HypernativeStatus />
          </div>
        )
      ) : (
        <header className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Transactions</h1>
            {tab === 'pending' && <HypernativeStatus />}
          </div>
          <div role="tablist" aria-label="Transactions" className="flex w-fit gap-0.5 rounded-[7px] bg-muted p-0.5">
            {TABS.map(({ value, label }) => {
              const isSelected = value === tab
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setTab(value)}
                  className={cn(
                    'h-6 cursor-pointer rounded-[5px] px-2.5 text-xs whitespace-nowrap transition-colors',
                    isSelected
                      ? 'bg-background font-medium text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </header>
      )}
      {tab === 'pending' ? (
        <QueuePage
          key={shell.safe ?? 'all'}
          safeName={shell.safe ? shell.pickedSafe?.name : undefined}
          onSafeFilterCleared={shell.safe ? openAllSafes : undefined}
        />
      ) : (
        <SpaceTransactionHistory spaceId={MOCK_SPACE_ID} />
      )}
    </main>
  )
}
