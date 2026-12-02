import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FoldHorizontal,
  House,
  Layers2,
  Menu,
  Moon,
  Plus,
  Sun,
  UnfoldHorizontal,
} from 'lucide-react'
import IconAction from '@safe-global/views/components/common/IconAction'
import Identicon from '@safe-global/views/components/common/Identicon'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import CopyButton from '@/components/common/CopyButton'
import { useDarkMode } from '@/hooks/useDarkMode'
import { useIsBelowMd, useMediaQuery } from '@/hooks/useMediaQuery'
import { useAppDispatch } from '@/store'
import { setDarkMode } from '@/store/settingsSlice'
import useLocalStorage from '@/services/local-storage/useLocalStorage'
import { getSafeAddress } from './fixtures'
import SpaceChainSelector from '@/components/common/SpaceSafeBar/SpaceChainSelector'
import SpaceNestedSafesButton from '@/components/common/SpaceSafeBar/SpaceNestedSafesButton'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useOwnersGetSafesByOwnerV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/owners'
import { BarTooltips } from './BarTooltips'
import { NewMenu } from './NewMenu'
import { ShellBrand } from './ShellBrand'
import { ScenarioBar } from './ScenarioBar'
import { useIsUnifiedShellWithoutSidebar } from '../../../public/hooks/useIsUnifiedShell'
import { StatusBar } from './StatusBar'
import { isSafeInPage } from './scenario'
import { SHELL_PAGES } from './shellPages'
import { SafeList } from './SafeList'
import { SafeRequestDialog } from './SafeRequestDialog'
import { useShell, type Shell } from './useShell'

/** The Safe's own tools, WalletConnect and Batch, need this much width beside the breadcrumbs. */
const WIDE_QUERY = '(min-width:1280px)'

const CRUMB_LINK_CLASS =
  'min-w-0 cursor-pointer truncate rounded-sm px-1 py-0.5 text-muted-foreground outline-hidden hover:bg-accent hover:text-foreground focus-visible:bg-accent'

const Separator = (): ReactElement => <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />

/** Where you are: Home (the Workspace's overview), the open Safe with its address, then the page. */
const Breadcrumbs = ({ shell }: { shell: Shell }): ReactElement => {
  const { workspace, pickedSafe, pageKey } = shell
  const page = pageKey ? SHELL_PAGES[pageKey] : undefined
  const isWorkspaceHome = pageKey === 'overview' && !pickedSafe
  const pageLabel = isWorkspaceHome
    ? undefined
    : page && ((!pickedSafe && page.workspaceLabel) || (isSafeInPage(shell.scenario) && page.inPageLabel) || page.label)

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex min-w-0 items-center gap-0.5 text-sm"
      data-testid="unified-breadcrumbs"
    >
      <button
        type="button"
        className={css.crumbHome}
        aria-label={workspace.name}
        aria-current={isWorkspaceHome ? 'page' : undefined}
        onClick={() => void shell.pickSafe(workspace.id, null, 'overview')}
        data-testid="unified-crumb-home"
      >
        <House strokeWidth={1.5} aria-hidden />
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
      <CrumbCopy text={getSafeAddress(safe)} />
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
      {head}
      <span className="text-muted-foreground">{middle}</span>
      {tail}
    </>
  )
}

/** Copy, drawn with the bar's own outline icon. CopyButton still handles the copying and its tooltip. */
/** Copies the address. `isCompact` is the 24px version, with a 14px icon, for beside a page title. */
export const CrumbCopy = ({ text, isCompact = false }: { text: string; isCompact?: boolean }): ReactElement => {
  const [isCopied, setIsCopied] = useState(false)
  useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 1000)
    return () => clearTimeout(timer)
  }, [isCopied])
  return (
    <CopyButton text={text} initialToolTipText="Copy address" onCopy={() => setIsCopied(true)}>
      <span
        className={
          isCompact
            ? 'inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&_svg]:size-3.5'
            : css.crumbCopy
        }
        data-testid="unified-crumb-copy"
      >
        {isCopied ? (
          <Check data-testid="copy-btn-icon" strokeWidth={1.5} />
        ) : (
          <Copy data-testid="copy-btn-icon" strokeWidth={1.5} />
        )}
      </span>
    </CopyButton>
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

const FULL_WIDTH_KEY = 'unifiedShell.fullWidth'

/** Pages are capped at 1440px. This lifts the cap, through an attribute the page CSS reads. */
const WidthToggle = (): ReactElement => {
  const [isFullWidth = false, setIsFullWidth] = useLocalStorage<boolean>(FULL_WIDTH_KEY)

  useEffect(() => {
    const root = document.documentElement
    if (isFullWidth) root.dataset.shellWidth = 'full'
    else delete root.dataset.shellWidth
    return () => {
      delete root.dataset.shellWidth
    }
  }, [isFullWidth])

  return (
    <IconAction
      onClick={() => setIsFullWidth(!isFullWidth)}
      aria-label={isFullWidth ? 'Max width' : 'Full width'}
      aria-pressed={isFullWidth}
      data-testid="unified-width-toggle"
    >
      {isFullWidth ? (
        <FoldHorizontal className="size-5" strokeWidth={ICON_STROKE} />
      ) : (
        <UnfoldHorizontal className="size-5" strokeWidth={ICON_STROKE} />
      )}
    </IconAction>
  )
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
  const isWhitePage = shell.scenario.surface === 'whitePage'
  // With no sidebar the bar holds the logo, and the prototype panel that normally lives in the sidebar.
  const isWithoutSidebar = useIsUnifiedShellWithoutSidebar()
  const isWide = useMediaQuery(WIDE_QUERY)
  const barRef = useRef<HTMLElement>(null)
  // Folded to the icon rail: the logo stands in for the toggle, and search moves into the rail.
  const isRail = !isSidebarOpen && !!onSidebarToggle

  return (
    <header
      ref={barRef}
      className={cn(
        'flex h-14 items-center bg-sidebar px-2 text-sidebar-foreground',
        isNarrow ? 'gap-0.5' : 'gap-2',
        css.refinedBar,
        isWhitePage && !isNarrow
          ? 'pointer-events-none gap-0 bg-transparent px-0'
          : 'pointer-events-auto border-b border-border',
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
          {isWithoutSidebar ? null : isWhitePage ? (
            // The logo block lives in the sidebar here, so it folds with it; this spacer tracks the sidebar's width.
            <span aria-hidden className={cn(css.sidebarSpacer, isRail && css.sidebarSpacerRail)} />
          ) : (
            <ShellBrand
              isRail={isRail}
              onToggle={onSidebarToggle}
              onSearch={onSearchClick}
              className={isRail ? css.railBlock : 'w-[214px]'}
            />
          )}
          <div
            className={cn(
              'flex min-w-0 flex-1 items-center gap-2 self-stretch',
              isWhitePage && ['pointer-events-auto', !isWithoutSidebar && 'pt-2', css.whitePageChrome],
            )}
          >
            <div
              className={cn(
                'flex min-w-0 flex-1 items-center gap-2 self-stretch',
                isWhitePage && [
                  'border-b border-border px-2',
                  !isWithoutSidebar && 'rounded-tl-[12px]',
                  css.whitePagePanel,
                ],
              )}
            >
              {/* No sidebar: one plain bar across the page, with the logo in it. */}
              {isWithoutSidebar && <ShellBrand isRail={false} onSearch={onSearchClick} className="w-[214px]" />}
              <Breadcrumbs shell={shell} />
              <span className="flex-1" />
              <span className={cn('flex items-center', css.barTools)}>
                <WidthToggle />
                <ThemeToggle />
                {renderTools({ showSafeTools: !!shell.safe && isWide, isCompact: false })}
              </span>
            </div>
          </div>
        </>
      )}
      <SafeRequestDialog shell={shell} />
      <BarTooltips barRef={barRef} />
      {isWithoutSidebar && <ScenarioBar />}
      {isWhitePage && !isNarrow && <StatusBar isRail={isRail} isFullWidth={isWithoutSidebar} />}
    </header>
  )
}
