import { useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronRight, Layers2, Menu, Moon, PanelLeft, Plus, Search, Sun } from 'lucide-react'
import IconAction from '@safe-global/views/components/common/IconAction'
import Identicon from '@safe-global/views/components/common/Identicon'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { AppRoutes } from '@/config/routes'
import CopyButton from '@/components/common/CopyButton'
import { LogoMark } from '@/components/common/SafeLogo'
import { useDarkMode } from '@/hooks/useDarkMode'
import { useIsBelowMd, useMediaQuery } from '@/hooks/useMediaQuery'
import { useAppDispatch } from '@/store'
import { setDarkMode } from '@/store/settingsSlice'
import SafeWordmark from '@/public/images/safe-wordmark.svg'
import { getSafeAddress } from './fixtures'
import SpaceChainSelector from '@/components/common/SpaceSafeBar/SpaceChainSelector'
import SpaceNestedSafesButton from '@/components/common/SpaceSafeBar/SpaceNestedSafesButton'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useOwnersGetSafesByOwnerV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/owners'
import { NewMenu } from './NewMenu'
import { SHELL_PAGES } from './shellPages'
import { SafeList } from './SafeList'
import { SafeRequestDialog } from './SafeRequestDialog'
import { useShell, type Shell } from './useShell'

/** The Safe's own tools, WalletConnect and Batch, need this much width beside the breadcrumbs. */
const WIDE_QUERY = '(min-width:1280px)'

const CRUMB_LINK_CLASS =
  'min-w-0 cursor-pointer truncate rounded-sm px-1 py-0.5 text-muted-foreground outline-hidden hover:bg-accent hover:text-foreground focus-visible:bg-accent'

const Separator = (): ReactElement => <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />

/** Where you are: the workspace, the open Safe with its address, then the page. Each step but the last goes back up. */
const Breadcrumbs = ({ shell }: { shell: Shell }): ReactElement => {
  const { workspace, pickedSafe, pageKey } = shell
  const page = pageKey ? SHELL_PAGES[pageKey] : undefined
  const pageLabel = page && ((!pickedSafe && page.workspaceLabel) || page.label)

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 items-center gap-0.5 text-sm"
      data-testid="unified-breadcrumbs"
    >
      <button
        type="button"
        className={CRUMB_LINK_CLASS}
        onClick={() => void shell.pickSafe(workspace.id, null, 'overview')}
      >
        {workspace.name}
      </button>
      {pickedSafe && (
        <>
          <Separator />
          <button
            type="button"
            className={CRUMB_LINK_CLASS}
            onClick={() => void shell.pickSafe(workspace.id, pickedSafe.safe, 'overview')}
          >
            {pickedSafe.name}
          </button>
          <SafeAddress key={pickedSafe.safe} safe={pickedSafe.safe} isFullByDefault={false} />
          <span className={css.crumbChips}>
            <SpaceChainSelector />
            <NestedSafes />
          </span>
        </>
      )}
      {pageLabel && (
        <>
          <Separator />
          <span className="truncate px-1 font-medium text-foreground" aria-current="page">
            {pageLabel}
          </span>
        </>
      )}
    </nav>
  )
}

export type AppBarToolsOptions = {
  /** WalletConnect and Batch belong to one Safe, so they show only with a Safe picked and room for them. */
  showSafeTools: boolean
  isCompact: boolean
}

export type UnifiedAppBarProps = {
  isSidebarOpen: boolean
  /** Undefined on a page without a sidebar. */
  onSidebarToggle?: () => void
  onSearchClick: () => void
  /** Notifications, WalletConnect, Batch and the wallet chip, as the production header builds them. */
  renderTools: (options: AppBarToolsOptions) => ReactNode
}

/** The open Safe's address in the breadcrumbs. Click to show it in full or shorten it again. */
const SafeAddress = ({ safe, isFullByDefault }: { safe: string; isFullByDefault: boolean }): ReactElement => {
  const [isFullChoice, setIsFullChoice] = useState<boolean | null>(null)
  const isFull = isFullChoice ?? isFullByDefault

  return (
    <span className="flex min-w-0 items-center gap-1">
      <button
        type="button"
        className="min-w-0 cursor-pointer truncate rounded-sm px-1 py-0.5 font-mono text-xs text-foreground outline-hidden hover:bg-accent focus-visible:bg-accent"
        aria-expanded={isFull}
        aria-label={`Safe address ${safe}. ${isFull ? 'Shorten it' : 'Show the full address'}`}
        onClick={() => setIsFullChoice(!isFull)}
        data-testid="unified-crumb-address"
      >
        <AddressText safe={safe} isFull={isFull} />
      </button>
      <CopyButton text={getSafeAddress(safe)} initialToolTipText="Copy address" />
    </span>
  )
}

/**
 * The address with its first and last characters in bold, as today's Safe bar shows it, so people can check it.
 * No chain prefix: the network logo sits right beside it.
 */
const AddressText = ({ safe, isFull }: { safe: string; isFull: boolean }): ReactElement => {
  const address = getSafeAddress(safe)
  const head = address.slice(0, 6)
  const tail = address.slice(-4)
  const middle = isFull ? address.slice(6, -4) : '…'
  return (
    <>
      <span className="font-semibold">{head}</span>
      <span className="text-muted-foreground">{middle}</span>
      <span className="font-semibold">{tail}</span>
    </>
  )
}

/** Today's nested Safes button, shown only when the open Safe owns other Safes. */
const NestedSafes = (): ReactElement | null => {
  const { safe } = useSafeInfo()
  const ownerAddress = safe.address.value
  const { currentData } = useOwnersGetSafesByOwnerV1Query(
    { chainId: safe.chainId, ownerAddress },
    { skip: !ownerAddress },
  )
  return currentData?.safes?.length ? <SpaceNestedSafesButton /> : null
}

/** Light or dark, from the app bar. The sidebar footer no longer holds the switch. */
const ThemeToggle = (): ReactElement => {
  const isDarkMode = useDarkMode()
  const dispatch = useAppDispatch()
  const label = isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <IconAction
      onClick={() => dispatch(setDarkMode(!isDarkMode))}
      aria-label={label}
      data-testid="unified-theme-toggle"
    >
      {isDarkMode ? (
        <Sun className="size-5" strokeWidth={ICON_STROKE} />
      ) : (
        <Moon className="size-5" strokeWidth={ICON_STROKE} />
      )}
    </IconAction>
  )
}

/** Below 900 the sidebar is a drawer, so the bar keeps the Safe's name and switches Safe in one tap. */
const SafeSwitcher = ({ shell }: { shell: Shell }): ReactElement => {
  const { pickedSafe, workspace, hasAllSafes } = shell
  const [isOpen, setIsOpen] = useState(false)
  const name = pickedSafe?.name ?? 'All Safes'

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md p-1 text-left outline-hidden hover:bg-accent focus-visible:bg-accent aria-expanded:bg-accent"
            aria-label={`${name} in ${workspace.name}. Switch Safe`}
            data-testid="unified-safe-switcher"
          />
        }
      >
        {pickedSafe ? (
          <span className="shrink-0">
            <Identicon address={getSafeAddress(pickedSafe.safe)} size={24} />
          </span>
        ) : (
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted">
            <Layers2 className="size-3.5" aria-hidden />
          </span>
        )}
        <span className="truncate text-sm font-semibold text-foreground">{name}</span>
        <ChevronDown className="size-4 shrink-0" aria-hidden />
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-72 p-2">
        <SafeList
          workspace={workspace}
          selected={pickedSafe?.safe ?? null}
          hasAllSafes={hasAllSafes}
          onPick={(safe) => {
            setIsOpen(false)
            void shell.pickSafe(workspace.id, safe)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** One bar across the whole app: logo and search, the open Safe's address, then tools and wallet. */
export const UnifiedAppBar = ({
  isSidebarOpen,
  onSidebarToggle,
  onSearchClick,
  renderTools,
}: UnifiedAppBarProps): ReactElement => {
  const shell = useShell()
  const isNarrow = useIsBelowMd()
  const isWide = useMediaQuery(WIDE_QUERY)
  const sidebarLabel = isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'

  const goToAccounts = (event: MouseEvent) => {
    event.preventDefault()
    void shell.pickSafe('accounts', null, 'overview')
  }

  return (
    <header
      className={cn(
        'flex h-14 items-center border-b border-border bg-sidebar px-2 text-sidebar-foreground',
        isNarrow ? 'gap-0.5' : 'gap-2',
        css.refinedBar,
      )}
      data-testid="unified-app-bar"
    >
      {isNarrow ? (
        <>
          {onSidebarToggle && (
            <IconAction onClick={onSidebarToggle} aria-label="Open sidebar menu">
              <Menu className="size-5" strokeWidth={ICON_STROKE} />
            </IconAction>
          )}
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <SafeSwitcher shell={shell} />
          </div>
          <NewMenu shell={shell} align="end" trigger={<IconAction aria-label="New" data-testid="unified-new-icon" />}>
            <Plus className="size-5" strokeWidth={ICON_STROKE} />
          </NewMenu>
          {renderTools({ showSafeTools: false, isCompact: true })}
        </>
      ) : (
        <>
          <div
            className={cn(
              'flex min-w-0 shrink-0 items-center justify-between gap-2',
              // Matches the sidebar's width, so search and the sidebar toggle never move.
              isSidebarOpen && 'w-[214px]',
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5 pl-2">
              <Link
                href={AppRoutes.welcome.accounts}
                onClick={goToAccounts}
                aria-label={`Safe ${shell.hasPro ? 'Pro' : 'Free'}, all Safe Accounts`}
                className="flex shrink-0 items-center gap-2 text-foreground"
                data-testid="logo-container"
              >
                <LogoMark />
                <SafeWordmark className="h-4 w-auto" aria-hidden />
                <Badge
                  variant={shell.hasPro ? 'success' : 'secondary'}
                  size="sm"
                  aria-hidden
                  data-testid="unified-tier-badge"
                >
                  {shell.hasPro ? 'Pro' : 'Free'}
                </Badge>
              </Link>
            </span>
            <span className="flex items-center">
              <IconAction onClick={onSearchClick} aria-label="Search">
                <Search className="size-5" strokeWidth={ICON_STROKE} />
              </IconAction>
              {onSidebarToggle && (
                <IconAction
                  onClick={onSidebarToggle}
                  aria-label={sidebarLabel}
                  aria-pressed={!isSidebarOpen}
                  data-testid="unified-sidebar-toggle"
                >
                  <PanelLeft className="size-5" strokeWidth={ICON_STROKE} />
                </IconAction>
              )}
            </span>
          </div>
          <Breadcrumbs shell={shell} />
          <span className="flex-1" />
          <ThemeToggle />
          {renderTools({ showSafeTools: !!shell.safe && isWide, isCompact: false })}
        </>
      )}
      <SafeRequestDialog shell={shell} />
    </header>
  )
}
