import { useRef, useState, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight, ChevronsUpDown, Sparkles, UserRound } from 'lucide-react'
import { SidebarMenuButton, useSidebar } from '@safe-global/views/components/ui/sidebar'
import { Avatar, AvatarFallback } from '@safe-global/views/components/ui/avatar'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { Separator } from '@safe-global/views/components/ui/separator'
import { cn } from '@safe-global/views/utils/cn'
import { getDeterministicColor } from '@/utils/colors'
import css from '../styles.module.css'
import { formatSafeCount, TRIAL_CTA, type MockWorkspace, type PlanSummary } from './fixtures'
import { MENU_ROW_CLASS, SafeList } from './SafeList'
import { PREVIEW_ROUTE, type WorkspaceId } from './scenario'
import { SHELL_PAGES, SWITCHER_PAGES, type ShellPageKey } from './shellPages'
import type { Shell } from './useShell'

const TONE_CLASS: Record<PlanSummary['tone'], string> = {
  neutral: 'text-muted-foreground',
  pro: 'text-green-500',
  warning: 'text-warning-strong',
}

const ROW_CLASS = cn(MENU_ROW_CLASS, 'aria-expanded:bg-accent')

const READ_ONLY_FOR_MEMBERS: ShellPageKey[] = ['members', 'plan', 'workspaceSettings']

const ContextAvatar = ({ workspace, small }: { workspace: MockWorkspace; small?: boolean }): ReactElement => {
  const isWorkspace = workspace.context === 'workspace'
  return (
    <Avatar className={small ? css.spaceSelectorItemAvatar : css.spaceSelectorAvatar}>
      <AvatarFallback
        className={cn(
          small ? css.spaceSelectorItemAvatarFallback : css.spaceSelectorAvatarFallback,
          !isWorkspace && 'bg-primary text-primary-foreground',
        )}
        style={isWorkspace ? { backgroundColor: getDeterministicColor(workspace.name) } : undefined}
      >
        {isWorkspace ? workspace.name.charAt(0) : <UserRound className="size-4" aria-hidden />}
      </AvatarFallback>
    </Avatar>
  )
}

type WorkspaceMenuProps = {
  shell: Shell
  /** The button that opens the menu, as a render element. Its content is `children`. */
  trigger: ReactElement
  children: ReactNode
  /** No room beside the menu, as in the phone drawer: the Safe list opens under its workspace. */
  isStacked?: boolean
  onNavigate?: () => void
  contentClassName?: string
}

/** One control for where you are: each workspace, and beside it the Safes of the one you point at. */
export const WorkspaceMenu = ({
  shell,
  trigger,
  children,
  isStacked = false,
  onNavigate,
  contentClassName,
}: WorkspaceMenuProps): ReactElement => {
  const { workspace, workspaces, isWorkspace, role, scenario } = shell
  const [isOpen, setIsOpen] = useState(false)
  const [listed, setListed] = useState<WorkspaceId | null>(null)
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const currentRow = useRef<HTMLButtonElement>(null)

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    setListed(open ? workspace.id : null)
    setIsSearchFocused(false)
  }

  const close = () => {
    handleOpenChange(false)
    onNavigate?.()
  }

  const pick = (target: MockWorkspace, safe: string | null) => {
    close()
    void shell.pickSafe(target.id, safe)
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger render={trigger}>{children}</PopoverTrigger>

      <PopoverContent
        side="bottom"
        align="start"
        initialFocus={currentRow}
        className={cn('w-(--anchor-width) min-w-56 gap-1 p-1', contentClassName)}
        data-testid="unified-workspace-menu"
      >
        <div className={cn(css.groupLabel, 'px-2 pt-1')}>Workspaces</div>
        {workspaces.map((w) => (
          <div key={w.id} className="relative">
            <button
              ref={w.id === workspace.id ? currentRow : undefined}
              type="button"
              className={ROW_CLASS}
              aria-expanded={listed === w.id}
              aria-label={`${w.name}, ${w.summary.short ?? w.summary.label}, ${formatSafeCount(w.safes.length)}`}
              onMouseEnter={() => setListed(w.id)}
              onFocus={() => setListed(w.id)}
              onClick={() => {
                setListed(w.id)
                setIsSearchFocused(true)
              }}
              data-testid={`unified-context-${w.id}`}
            >
              <ContextAvatar workspace={w} small />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{w.name}</span>
                <span
                  className={cn(
                    'truncate text-xs',
                    w.summary.badge === 'Free' ? 'text-muted-foreground' : 'text-green-500',
                  )}
                >
                  {w.summary.badge}
                </span>
              </span>
              <Badge variant="secondary" size="sm" aria-hidden>
                {w.safes.length}
              </Badge>
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </button>
            {listed === w.id && (
              <div
                className={
                  isStacked
                    ? 'py-1 pl-2'
                    : 'absolute top-0 left-full z-10 ml-2 w-64 rounded-lg bg-popover p-2 shadow-lg ring-1 ring-foreground/10'
                }
              >
                <SafeList
                  key={String(isSearchFocused)}
                  workspace={w}
                  selected={w.id === workspace.id ? (shell.safe ?? null) : undefined}
                  hasAllSafes={w.context === 'workspace' || w.safes.length > 1}
                  onPick={(safe) => pick(w, safe)}
                  autoFocus={isSearchFocused}
                />
              </div>
            )}
          </div>
        ))}

        <Separator className="my-1" />

        {isWorkspace &&
          SWITCHER_PAGES.map((key) => {
            const page = SHELL_PAGES[key]
            const link = shell.getLink(key)
            if (link.kind === 'pickSafe') return null
            return (
              <Link
                key={key}
                href={link.href}
                className={ROW_CLASS}
                onClick={close}
                data-testid={`unified-menu-${key}`}
              >
                <page.icon className={cn('size-4 shrink-0', css.dropdownIcon)} aria-hidden />
                <span className="flex-1">{page.label}</span>
                {link.kind === 'preview' && <span className="text-xs text-muted-foreground">Pro</span>}
                {role === 'member' && READ_ONLY_FOR_MEMBERS.includes(key) && (
                  <span className="text-xs text-muted-foreground">View only</span>
                )}
              </Link>
            )
          })}

        {scenario.plan === 'free' && (
          <Link
            href={{ pathname: PREVIEW_ROUTE, query: { feature: 'plan', ...(shell.safe ? { safe: shell.safe } : {}) } }}
            className={cn(ROW_CLASS, 'font-semibold')}
            onClick={close}
            data-testid="unified-trial-cta"
          >
            <Sparkles className="size-4 shrink-0 text-green-500" aria-hidden />
            {role === 'admin' ? TRIAL_CTA : 'See what Pro adds'}
          </Link>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** The switcher as the sidebar's first item. */
export const WorkspaceSwitcher = ({ shell }: { shell: Shell }): ReactElement => {
  const { workspace } = shell
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <WorkspaceMenu
      shell={shell}
      isStacked={isMobile}
      onNavigate={() => isMobile && setOpenMobile(false)}
      trigger={
        <SidebarMenuButton
          size="lg"
          className={css.spaceSelector}
          aria-label={`${workspace.name}, ${workspace.summary.short ?? workspace.summary.label}, ${formatSafeCount(workspace.safes.length)}. Switch workspace or Safe`}
          data-testid="unified-workspace-switcher"
        />
      }
    >
      <ContextAvatar workspace={workspace} />
      <div className={css.spaceSelectorText}>
        <span className={css.spaceSelectorName}>{workspace.name}</span>
        <span className={cn(css.spaceSelectorSubtitle, 'block truncate', TONE_CLASS[workspace.summary.tone])}>
          {workspace.summary.short ?? workspace.summary.label}
        </span>
      </div>
      <span className="ml-auto flex shrink-0 items-center gap-1 group-data-[collapsible=icon]:hidden">
        <Badge variant="secondary" size="sm" className={css.switcherCount} aria-hidden>
          {workspace.safes.length}
        </Badge>
        <ChevronsUpDown className="size-4" aria-hidden />
      </span>
    </WorkspaceMenu>
  )
}
