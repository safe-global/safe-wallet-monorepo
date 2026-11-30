import { useCallback, useState, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { NO_SPACE_QUEUE_FILTERS, type SpaceQueueFilters } from '../../../hooks/useSpaceQueue'
import SpaceTransactionHistory from '../../SpaceTransactions/SpaceTransactionHistory'
import SpaceTransactionQueue from '../../SpaceTransactions/SpaceTransactionQueue'
import { getSafeAddress, MOCK_SPACE_ID } from './fixtures'
import { PAGE_MAIN_CLASS } from './HomePages'
import { getShellLink } from './shellPages'
import type { Shell } from './useShell'

/** The chain prefixes the mock Safes use. */
const CHAIN_IDS: Record<string, string> = { sep: '11155111', eth: '1' }

type TransactionsTab = 'pending' | 'history'

const TABS: { value: TransactionsTab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'history', label: 'History' },
]

const getSafeFilter = (safe: string | undefined): SpaceQueueFilters => {
  if (!safe) return NO_SPACE_QUEUE_FILTERS
  const chainId = CHAIN_IDS[safe.split(':')[0]] ?? '11155111'
  return { ...NO_SPACE_QUEUE_FILTERS, safes: [{ chainId, safeAddress: getSafeAddress(safe) }] }
}

/**
 * The Transactions page that shipped for Workspaces, for every Safe at the Workspace level and filtered to the open
 * Safe inside one. Clearing that Safe filter goes back to the Workspace's page, with every Safe.
 */
export const WorkspaceTransactions = ({ shell }: { shell: Shell }): ReactElement => {
  const router = useRouter()
  const [tab, setTab] = useState<TransactionsTab>('pending')

  const openAllSafes = useCallback(() => {
    const link = getShellLink('transactions', { ...shell.context, safe: undefined })
    if (link.kind !== 'pickSafe') void router.push(link.href)
  }, [router, shell.context])

  return (
    <main className={cn(PAGE_MAIN_CLASS, css.txPage)} data-testid="unified-workspace-transactions">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Transactions</h1>
        {/* The page's tabs sit where the overview's tags do, as the Prototype panel's segmented control. */}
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
      {tab === 'pending' ? (
        <SpaceTransactionQueue
          key={shell.safe ?? 'all'}
          spaceId={MOCK_SPACE_ID}
          initialFilters={getSafeFilter(shell.safe)}
          onSafeFilterCleared={shell.safe ? openAllSafes : undefined}
        />
      ) : (
        <SpaceTransactionHistory spaceId={MOCK_SPACE_ID} />
      )}
    </main>
  )
}
