import { useRef, type MouseEvent, type ReactElement } from 'react'
import Link from 'next/link'
import { ArrowLeft, PanelLeft, Search } from 'lucide-react'
import IconAction from '@safe-global/views/components/common/IconAction'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { useSidebar } from '@safe-global/views/components/ui/sidebar'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { AppRoutes } from '@/config/routes'
import { LogoMark } from '@/components/common/SafeLogo'
import SafeWordmark from '@/public/images/safe-wordmark.svg'
import { useAppDispatch } from '@/store'
import { openGlobalSearch } from '@/features/global-search/public/store/globalSearchSlice'
import { BarTooltips } from './BarTooltips'
import { isSafeInPage } from './scenario'
import { useShell } from './useShell'

type ShellBrandProps = {
  /** Folded to the icon rail: the logo stands in for the toggle, and search moves into the rail. */
  isRail: boolean
  onToggle?: () => void
  onSearch: () => void
  className?: string
}

/** Logo, plan, search and the sidebar toggle. */
export const ShellBrand = ({ isRail, onToggle, onSearch, className }: ShellBrandProps): ReactElement => {
  const shell = useShell()
  const toggleLabel = isRail ? 'Show sidebar' : 'Hide sidebar'

  const goToAccounts = (event: MouseEvent) => {
    event.preventDefault()
    void shell.pickSafe('accounts', null, 'overview')
  }
  // Inside a Safe the logo gives way to the way back to its Workspace.
  // The "In page" layout keeps the Workspace's sidebar inside a Safe, so there's nothing to go back to.
  const hasBack = !!shell.safe && shell.hasAllSafes && !(shell.isWorkspace && isSafeInPage(shell.scenario))

  return (
    <div className={cn('flex min-w-0 shrink-0 items-center justify-between gap-2', css.refinedBar, className)}>
      {isRail ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={toggleLabel}
          aria-pressed
          className={cn('group/expand', css.railToggle)}
          data-testid="unified-sidebar-toggle"
        >
          <span className={cn('group-hover/expand:hidden', css.brandLockup)}>
            <LogoMark />
          </span>
          <PanelLeft className="hidden size-4 group-hover/expand:block" strokeWidth={1.5} />
        </button>
      ) : (
        <>
          {hasBack ? (
            <button
              type="button"
              onClick={() => void shell.pickSafe(shell.workspace.id, null)}
              aria-label={`Back to ${shell.workspace.name}`}
              className={css.brandBack}
              data-testid="unified-safe-back"
            >
              <ArrowLeft aria-hidden />
              <span className="truncate">{shell.workspace.name}</span>
            </button>
          ) : (
            <Link
              href={AppRoutes.welcome.accounts}
              onClick={goToAccounts}
              aria-label={`Safe ${shell.hasPro ? 'Pro' : 'Free'}, all Safe Accounts`}
              className={cn('flex shrink-0 items-center pl-2.5 text-foreground', css.brandLockup)}
              data-testid="logo-container"
            >
              <LogoMark />
              <SafeWordmark className={css.brandWordmark} aria-hidden />
              <span
                className={cn(css.brandTier, shell.hasPro && css.brandTierPro)}
                aria-hidden
                data-testid="unified-tier-badge"
              >
                {shell.hasPro ? 'Pro' : 'Free'}
              </span>
            </Link>
          )}
          <span className={cn('flex items-center', css.brandTools)}>
            <IconAction onClick={onSearch} aria-label="Search">
              <Search className="size-5" strokeWidth={ICON_STROKE} />
            </IconAction>
            {onToggle && (
              <IconAction
                onClick={onToggle}
                aria-label={toggleLabel}
                aria-pressed={false}
                data-testid="unified-sidebar-toggle"
              >
                <PanelLeft className="size-5" strokeWidth={ICON_STROKE} />
              </IconAction>
            )}
          </span>
        </>
      )}
    </div>
  )
}

/** White page: the logo block heads the sidebar, so it folds and slides with it. */
export const SidebarBrand = (): ReactElement => {
  const { state, isMobile, toggleSidebar } = useSidebar()
  const dispatch = useAppDispatch()
  const ref = useRef<HTMLDivElement>(null)
  const isRail = state === 'collapsed' && !isMobile

  return (
    <div ref={ref} className="flex h-14 shrink-0 items-center px-2 pt-2" data-testid="unified-sidebar-brand">
      <ShellBrand
        isRail={isRail}
        onToggle={toggleSidebar}
        onSearch={() => dispatch(openGlobalSearch())}
        className={isRail ? css.railBlock : 'w-full'}
      />
      <BarTooltips barRef={ref} />
    </div>
  )
}
