import { useContext, type ReactElement } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Repeat2, Settings } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import CheckWallet from '@/components/common/CheckWallet'
import { TxModalContext } from '@/components/tx-flow'
import { TokenTransferFlow } from '@/components/tx-flow/flows/TokenTransferFlow'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { getSafeAddress } from './fixtures'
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
]

/** One page: what isn't a section or a header button sits in More. */
const MORE_ACTIONS: { key: ShellPageKey; label?: string }[] = [
  { key: 'bridge' },
  { key: 'stake' },
  { key: 'earn' },
  { key: 'apps' },
  { key: 'addressBook', label: 'Contacts' },
]

const hrefOf = (shell: Shell, key: ShellPageKey) => {
  const link = shell.getLink(key)
  return link.kind === 'pickSafe' ? undefined : link.href
}

/** The open Safe's network, signers and version. */
export const SafeTags = (): ReactElement => {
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
    </div>
  )
}

/** One page: the verbs that used to be tabs, as buttons beside the Safe's name. */
const SafeActions = ({ shell }: { shell: Shell }): ReactElement => {
  const { setTxFlow } = useContext(TxModalContext)
  const swap = hrefOf(shell, 'swap')
  const settings = hrefOf(shell, 'settings')
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="unified-safe-actions">
      <CheckWallet allowSpendingLimit noTooltip>
        {(isOk) => (
          <Button size="sm" disabled={!isOk} onClick={() => setTxFlow(<TokenTransferFlow />)}>
            <ArrowUpRight aria-hidden />
            Send
          </Button>
        )}
      </CheckWallet>
      <Button size="sm" variant="secondary">
        <ArrowDownLeft aria-hidden />
        Receive
      </Button>
      {swap && (
        <Button size="sm" variant="secondary" nativeButton={false} render={<Link href={swap} />}>
          <Repeat2 aria-hidden />
          Swap
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="sm" variant="secondary" />}>
          More
          <ChevronDown aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {MORE_ACTIONS.map(({ key, label }) => {
            const href = hrefOf(shell, key)
            if (!href) return null
            const Icon = SHELL_PAGES[key].icon
            return (
              <DropdownMenuItem key={key} className="min-h-8 cursor-pointer gap-2" render={<Link href={href} />}>
                <Icon aria-hidden />
                {label ?? SHELL_PAGES[key].label}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {settings && (
        <Button
          size="icon-sm"
          variant="secondary"
          aria-label="Safe settings"
          nativeButton={false}
          render={<Link href={settings} />}
        >
          <Settings aria-hidden />
        </Button>
      )}
    </div>
  )
}

/**
 * The open Safe heads the page instead of taking over the sidebar: with its pages as tabs, or on one page with its
 * actions beside its name and a small switch between Overview, Assets, Transactions and Activity.
 */
export const SafeHeader = (): ReactElement | null => {
  const shell = useShell()
  const { query } = useRouter()
  const { pickedSafe } = shell
  if (!isSafeInPage(shell.scenario) || !pickedSafe) return null
  const isHistory = query.tab === 'history'
  const isOnePage = shell.scenario.safeNav === 'onePage'
  const name = <h1 className="truncate text-2xl leading-none font-bold">{pickedSafe.name}</h1>

  return (
    <header
      className={cn('mx-auto flex w-full max-w-[1440px] flex-col gap-4', css.pageMain, css.safeHeader)}
      data-testid="unified-safe-header"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0">
            <Identicon address={getSafeAddress(pickedSafe.safe)} size={36} />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            {name}
            <SafeTags />
          </div>
        </div>
        {isOnePage && <SafeActions shell={shell} />}
      </div>
      {isOnePage && (
        <nav
          aria-label={`${pickedSafe.name} views`}
          className="flex w-fit gap-0.5 rounded-[7px] bg-muted p-0.5"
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
                  'flex h-6 items-center rounded-[5px] px-2.5 text-xs whitespace-nowrap transition-colors',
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
