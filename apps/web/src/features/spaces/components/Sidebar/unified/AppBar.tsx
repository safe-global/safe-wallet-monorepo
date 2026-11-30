import { useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronDown, Layers2, Menu, PanelLeft, Plus, Search } from 'lucide-react'
import IconAction from '@safe-global/views/components/common/IconAction'
import Identicon from '@safe-global/views/components/common/Identicon'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { cn } from '@safe-global/views/utils/cn'
import { AppRoutes } from '@/config/routes'
import CopyButton from '@/components/common/CopyButton'
import { LogoMark } from '@/components/common/SafeLogo'
import { useIsBelowMd, useMediaQuery } from '@/hooks/useMediaQuery'
import SafeWordmark from '@/public/images/safe-wordmark.svg'
import { formatSafeAddress, formatSafeCount, getSafeAddress, getTrialStatus, type PlanSummary } from './fixtures'
import { NewMenu } from './NewMenu'
import { SafeList } from './SafeList'
import { SafeRequestDialog } from './SafeRequestDialog'
import { useShell, type Shell } from './useShell'
import { WorkspaceMenu } from './WorkspaceSwitcher'

/** The address shows in full from this width up, where it fits beside the tools. */
const FULL_ADDRESS_QUERY = '(min-width:1280px)'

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

/** The open Safe's address, the only thing between the logo and the tools. Click to shorten or lengthen it. */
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
        {formatSafeAddress(safe, isFull)}
      </button>
      <CopyButton text={getSafeAddress(safe)} initialToolTipText="Copy address" />
    </span>
  )
}

const BADGE_VARIANT: Record<PlanSummary['tone'], 'secondary' | 'success' | 'warning'> = {
  neutral: 'secondary',
  pro: 'success',
  warning: 'warning',
}

/** The workspace's name and plan beside the logo, in place of the Safe wordmark. It opens the workspace switcher. */
const WorkspaceBrand = ({ shell }: { shell: Shell }): ReactElement => {
  const { name, summary, safes } = shell.workspace
  return (
    <WorkspaceMenu
      shell={shell}
      contentClassName="w-60"
      trigger={
        <button
          type="button"
          className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 outline-hidden hover:bg-accent focus-visible:bg-accent aria-expanded:bg-accent"
          aria-label={`${name}, ${summary.badge} plan, ${formatSafeCount(safes.length)}. Switch workspace or Safe`}
          data-testid="unified-workspace-brand"
        />
      }
    >
      <span className="truncate text-sm font-semibold text-foreground" title={name}>
        {name}
      </span>
      <Badge variant={BADGE_VARIANT[summary.tone]} size="sm" data-testid="unified-plan-badge">
        {summary.badge}
      </Badge>
      <ChevronDown className="size-4 shrink-0" aria-hidden />
    </WorkspaceMenu>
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
  const isWide = useMediaQuery(FULL_ADDRESS_QUERY)
  const sidebarLabel = isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'
  const isWorkspaceInBrand = shell.scenario.brand === 'workspace'
  const tier = shell.workspace.summary
  const trial = getTrialStatus(shell.scenario)
  const trialTone = trial?.stage === 'warning' || trial?.stage === 'lastDay' ? 'warning' : 'pro'
  const planLink = shell.getLink('plan')

  const goToAccounts = (event: MouseEvent) => {
    event.preventDefault()
    void shell.pickSafe('accounts', null, 'overview')
  }

  return (
    <header
      className={cn(
        'flex h-14 items-center border-b border-border bg-sidebar px-2 text-sidebar-foreground',
        isNarrow ? 'gap-0.5' : 'gap-2',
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
              // A long tier badge or workspace name may push this side past the sidebar's edge.
              isSidebarOpen && 'max-w-[420px] min-w-[214px]',
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5 pl-2">
              <Link
                href={AppRoutes.welcome.accounts}
                onClick={goToAccounts}
                aria-label={
                  isWorkspaceInBrand ? 'Safe, all Safe Accounts' : `Safe, ${tier.badge} plan, all Safe Accounts`
                }
                className="flex shrink-0 items-center gap-2 text-foreground"
                data-testid="logo-container"
              >
                <LogoMark />
                {!isWorkspaceInBrand && <SafeWordmark className="h-4 w-auto" aria-hidden />}
                {!isWorkspaceInBrand && !trial?.badge && (
                  <Badge variant={BADGE_VARIANT[tier.tone]} size="sm" aria-hidden data-testid="unified-tier-badge">
                    {tier.badge}
                  </Badge>
                )}
              </Link>
              {!isWorkspaceInBrand && trial?.badge && planLink.kind !== 'pickSafe' && (
                <Link
                  href={planLink.href}
                  className="shrink-0 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`${trial.badge}. See your plan and upgrade`}
                  data-testid="unified-trial-badge"
                >
                  <Badge variant={BADGE_VARIANT[trialTone]} size="sm" className="cursor-pointer">
                    {trial.badge}
                  </Badge>
                </Link>
              )}
              {isWorkspaceInBrand && <WorkspaceBrand shell={shell} />}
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
          {shell.safe && <SafeAddress key={shell.safe} safe={shell.safe} isFullByDefault={isWide} />}
          <span className="flex-1" />
          {renderTools({ showSafeTools: !!shell.safe && isWide, isCompact: false })}
        </>
      )}
      <SafeRequestDialog shell={shell} />
    </header>
  )
}
