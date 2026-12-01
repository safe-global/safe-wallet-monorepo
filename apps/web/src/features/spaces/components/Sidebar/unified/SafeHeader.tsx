import { useContext, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import CheckWallet from '@/components/common/CheckWallet'
import { TxModalContext } from '@/components/tx-flow'
import { TokenTransferFlow } from '@/components/tx-flow/flows/TokenTransferFlow'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { CrumbCopy } from './AppBar'
import { getSafeAddress } from './fixtures'
import { HypernativeTags } from './HypernativeStatus'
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

/** One page: the views worth switching between, as a small segmented control. Activity is the Safe's history. */
const ONE_PAGE_VIEWS: { key: ShellPageKey; label: string; isHistory?: boolean }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'assets', label: 'Assets' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'transactions', label: 'Activity', isHistory: true },
  { key: 'apps', label: 'Apps' },
  { key: 'addressBook', label: 'Contacts' },
  { key: 'settings', label: 'Settings' },
]

/** One page: the verbs that used to be tabs, as icon buttons. Send leads, filled. */
const ACTION_PAGES: ShellPageKey[] = ['swap', 'bridge', 'stake', 'earn']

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

/** The switch and the action bar share one look: a grey track of 28px segments with 12px labels. */
const TRACK_CLASS = 'flex w-fit gap-0.5 rounded-[7px] bg-muted p-0.5'
const SEGMENT_CLASS =
  'flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-xs whitespace-nowrap transition-colors [&_svg]:size-3.5'
const ACTION_CLASS = cn(
  SEGMENT_CLASS,
  'cursor-pointer text-muted-foreground hover:bg-background hover:text-foreground disabled:cursor-default disabled:opacity-50',
)

/** One page: Send, Receive, Swap, Bridge, Stake and Earn, labelled like the switch beside them. Send leads. */
const SafeActionBar = ({ shell }: { shell: Shell }): ReactElement => {
  const { setTxFlow } = useContext(TxModalContext)
  return (
    <div role="toolbar" aria-label="Safe actions" className={TRACK_CLASS} data-testid="unified-safe-actions">
      <CheckWallet allowSpendingLimit noTooltip>
        {(isOk) => (
          <button
            type="button"
            className={cn(ACTION_CLASS, 'font-medium text-foreground')}
            disabled={!isOk}
            onClick={() => setTxFlow(<TokenTransferFlow />)}
          >
            <ArrowUpRight aria-hidden />
            Send
          </button>
        )}
      </CheckWallet>
      <button type="button" className={ACTION_CLASS}>
        <ArrowDownLeft aria-hidden />
        Receive
      </button>
      {ACTION_PAGES.map((key) => {
        const href = hrefOf(shell, key)
        if (!href) return null
        const { label, icon: Icon } = SHELL_PAGES[key]
        return (
          <Link key={key} href={href} className={ACTION_CLASS}>
            <Icon aria-hidden />
            {label}
          </Link>
        )
      })}
    </div>
  )
}

/**
 * The open Safe heads the page instead of taking over the sidebar: with its pages as tabs, or on one page with its
 * views (Settings last) and actions as two matching bars on one row, and its address a click away beside its name.
 */
export const SafeHeader = (): ReactElement | null => {
  const shell = useShell()
  const { query } = useRouter()
  const { pickedSafe } = shell
  if (!isSafeInPage(shell.scenario) || !pickedSafe) return null
  const isHistory = query.tab === 'history'
  const isOnePage = shell.scenario.safeNav === 'onePage'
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
          <CrumbCopy text={getSafeAddress(pickedSafe.safe)} />
        </div>
        <SafeTags>
          <HypernativeTags showLogin={hasHypernative} />
        </SafeTags>
      </div>
      {isOnePage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label={`${pickedSafe.name} views`} className={TRACK_CLASS} data-testid="unified-safe-views">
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
                </Link>
              )
            })}
          </nav>
          <SafeActionBar shell={shell} />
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
