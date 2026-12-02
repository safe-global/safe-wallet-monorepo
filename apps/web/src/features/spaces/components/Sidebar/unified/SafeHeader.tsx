import type { ReactElement, ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ChevronDown } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { CrumbCopy } from './AppBar'
import { getSafeAddress } from './fixtures'
import { HypernativeTags } from './HypernativeStatus'
import { NewMenu } from './NewMenu'
import { getQueuedForSafe } from './queue/QueuePage'
import { isSafeInPage } from './scenario'
import { SHELL_PAGES, type ShellPageKey } from './shellPages'
import { useShell, type Shell } from './useShell'

/** Today's Safe pages, as tabs. The Safe's address book is "Contacts", so it doesn't read as the Workspace's. */
const SAFE_TABS: { key: ShellPageKey; label?: string }[] = [
  { key: 'overview' },
  { key: 'assets' },
  { key: 'transactions' },
  { key: 'addressBook', label: 'Contacts' },
  { key: 'apps' },
  { key: 'swap' },
  { key: 'bridge' },
  { key: 'earn' },
  { key: 'stake' },
  { key: 'settings' },
]

/**
 * One page: the views worth switching between, as a small segmented control. Transactions opens on what's pending, with
 * its count; History is what executed.
 */
const ONE_PAGE_VIEWS: { key: ShellPageKey; label: string; isHistory?: boolean }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'assets', label: 'Assets' },
  { key: 'earn', label: 'Treasury' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'transactions', label: 'History', isHistory: true },
  { key: 'apps', label: 'Apps' },
  { key: 'addressBook', label: 'Contacts' },
  { key: 'settings', label: 'Settings' },
]

const hrefOf = (shell: Shell, key: ShellPageKey) => {
  const link = shell.getLink(key)
  return link.kind === 'pickSafe' ? undefined : link.href
}

/** The open Safe's network, signers and version, then any tags the caller adds. */
export const SafeTags = ({ children }: { children?: ReactNode }): ReactElement => {
  const { safe, safeLoaded } = useSafeInfo()
  const chain = useCurrentChain()
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="unified-overview-tags">
      {chain && (
        <Badge variant="outline" size="sm">
          {chain.chainName}
        </Badge>
      )}
      {safeLoaded && (
        <>
          <Badge variant="outline" size="sm">
            {safe.threshold}/{safe.owners.length} signers
          </Badge>
          {safe.version && (
            <Badge variant="outline" size="sm">
              Safe {safe.version}
            </Badge>
          )}
        </>
      )}
      {children}
    </div>
  )
}

/** The views switch: a grey track of 28px segments with 12px labels. */
const TRACK_CLASS = 'flex w-fit gap-0.5 rounded-[7px] bg-muted p-0.5'
const SEGMENT_CLASS =
  'flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-xs whitespace-nowrap transition-colors [&_svg]:size-3.5'

/** One page: every action on the open Safe behind one primary button, the same menu as the sidebar's New. */
const SafeNewButton = ({ shell }: { shell: Shell }): ReactElement => (
  <NewMenu
    shell={shell}
    align="end"
    openOnHover={false}
    trigger={<Button size="sm" className="shrink-0" data-testid="unified-safe-new" />}
  >
    New
    <ChevronDown aria-hidden />
  </NewMenu>
)

/**
 * The open Safe heads the page instead of taking over the sidebar: with its pages as tabs, or on one page with its
 * views (Settings last) and New on one row, and its address a click away beside its name.
 */
export const SafeHeader = (): ReactElement | null => {
  const shell = useShell()
  const { query } = useRouter()
  const { pickedSafe } = shell
  if (!isSafeInPage(shell.scenario) || !pickedSafe) return null
  const isHistory = query.tab === 'history'
  const isOnePage = shell.scenario.safeNav === 'onePage'
  const pendingCount = getQueuedForSafe(pickedSafe.name).count
  const name = <h1 className="truncate text-2xl leading-none font-bold">{pickedSafe.name}</h1>
  // Where you sign: the Overview's queue and pending Transactions.
  const hasHypernative = shell.pageKey === 'transactions' ? !isHistory : shell.pageKey === 'overview'

  return (
    <header
      className={cn('mx-auto flex w-full max-w-[1440px] flex-col gap-4', css.pageMain, css.safeHeader)}
      data-testid="unified-safe-header"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0">
            <Identicon address={getSafeAddress(pickedSafe.safe)} size={24} />
          </span>
          {name}
          <CrumbCopy text={getSafeAddress(pickedSafe.safe)} isCompact />
        </div>
        <SafeTags>
          <HypernativeTags showLogin={hasHypernative} />
        </SafeTags>
      </div>
      {isOnePage && (
        <div className="flex items-center justify-between gap-3">
          {/* Narrow, the views scroll and New keeps its place. */}
          <nav
            aria-label={`${pickedSafe.name} views`}
            className={cn(TRACK_CLASS, 'min-w-0 overflow-x-auto [scrollbar-width:none]')}
            data-testid="unified-safe-views"
          >
            {ONE_PAGE_VIEWS.map((view) => {
              const href = hrefOf(shell, view.key)
              if (!href) return null
              const isActive = shell.pageKey === view.key && isHistory === !!view.isHistory
              return (
                <Link
                  key={view.label}
                  href={view.isHistory ? { ...href, query: { ...href.query, tab: 'history' } } : href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    SEGMENT_CLASS,
                    isActive
                      ? 'bg-background font-medium text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {view.label}
                  {view.key === 'transactions' && !view.isHistory && pendingCount > 0 && (
                    <span
                      className="rounded-full bg-muted-foreground/15 px-1.5 text-[10px] leading-4 font-medium tabular-nums"
                      aria-label={`${pendingCount} pending`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
          <SafeNewButton shell={shell} />
        </div>
      )}
      {!isOnePage && (
        <nav aria-label={`${pickedSafe.name} pages`} className={cn('flex overflow-x-auto', css.safeTabs)}>
          {SAFE_TABS.map(({ key, label }) => {
            const href = hrefOf(shell, key)
            if (!href) return null
            const isActive = shell.pageKey === key
            return (
              <Link
                key={key}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex h-10 shrink-0 items-center px-3 text-sm whitespace-nowrap transition-colors',
                  isActive ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
                  css.safeTab,
                )}
                data-testid={`unified-safe-tab-${key}`}
              >
                {label ?? SHELL_PAGES[key].label}
              </Link>
            )
          })}
        </nav>
      )}
    </header>
  )
}
