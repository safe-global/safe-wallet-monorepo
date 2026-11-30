import { useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight, ChevronsUpDown, Feather, Plus, Sparkles, UserRound } from 'lucide-react'
import { SidebarMenuButton, useSidebar } from '@safe-global/views/components/ui/sidebar'
import { Avatar, AvatarFallback } from '@safe-global/views/components/ui/avatar'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { Separator } from '@safe-global/views/components/ui/separator'
import { cn } from '@safe-global/views/utils/cn'
import { AppRoutes } from '@/config/routes'
import css from '../styles.module.css'
import { formatSafeCount, getWorkspaceColor, TRIAL_CTA, type MockWorkspace, type PlanSummary } from './fixtures'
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

/** Pro Workspaces wear a tag colour and their initial. Free ones, and My accounts, are black with an icon. */
const ContextAvatar = ({ workspace, small }: { workspace: MockWorkspace; small?: boolean }): ReactElement => {
  const isPro = workspace.context === 'workspace' && workspace.summary.hasPro
  const color = isPro ? getWorkspaceColor(workspace.name) : undefined
  const FreeIcon = workspace.context === 'accounts' ? UserRound : Feather
  return (
    <Avatar className={cn(small ? css.spaceSelectorItemAvatar : css.spaceSelectorAvatar, small && 'size-6 rounded-md')}>
      <AvatarFallback
        className={cn(
          small ? css.spaceSelectorItemAvatarFallback : css.spaceSelectorAvatarFallback,
          small && 'rounded-md text-[11px]',
          isPro ? css.workspaceTagAvatar : 'bg-primary text-primary-foreground',
        )}
        style={
          color
            ? ({
                '--ws-bg': color.bg,
                '--ws-fg': color.fg,
                '--ws-dark-bg': color.darkBg,
                '--ws-dark-fg': color.darkFg,
              } as CSSProperties)
            : undefined
        }
        data-testid={isPro ? 'unified-workspace-avatar-pro' : 'unified-workspace-avatar-free'}
      >
        {isPro ? workspace.name.charAt(0) : <FreeIcon className="size-3.5" strokeWidth={1.75} aria-hidden />}
      </AvatarFallback>
    </Avatar>
  )
}

/** A 24px slot, the avatar's width, so action icons line up under the workspace avatar. */
const IconSlot = ({ children }: { children: ReactNode }): ReactElement => (
  <span className="flex size-6 shrink-0 items-center justify-center">{children}</span>
)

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

/** The current workspace and what you can do in it, then the other workspaces, with the Safes of the one you point at. */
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
  const currentRow = useRef<HTMLButtonElement>(null)

  // After a switch the menu stays open on the new workspace until the pointer leaves it or you click outside.
  const [isKeptOpen, setIsKeptOpen] = useState(false)

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    setListed(open ? workspace.id : null)
    if (!open) setIsKeptOpen(false)
  }

  const switchTo = (target: MockWorkspace) => {
    setIsKeptOpen(true)
    setListed(target.id)
    void shell.pickSafe(target.id, null)
  }

  const close = () => {
    handleOpenChange(false)
    onNavigate?.()
  }

  const pick = (target: MockWorkspace, safe: string | null) => {
    close()
    void shell.pickSafe(target.id, safe)
  }

  const addressBookLink = shell.getLink('addressBook')
  const addressBookHref = addressBookLink.kind === 'pickSafe' ? undefined : addressBookLink.href

  // The Safes of the workspace you point at, beside the menu, or under it in the phone drawer.
  const safeListFor = (w: MockWorkspace): ReactNode =>
    listed === w.id && (
      <div
        className={
          isStacked
            ? 'py-1 pl-2'
            : 'absolute top-0 left-full z-10 ml-2 w-64 rounded-lg bg-popover p-2 shadow-lg ring-1 ring-foreground/10'
        }
      >
        <SafeList
          workspace={w}
          selected={w.id === workspace.id ? (shell.safe ?? null) : undefined}
          hasAllSafes={w.context === 'workspace' || w.safes.length > 1}
          onPick={(safe) => pick(w, safe)}
        />
      </div>
    )

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger render={trigger}>{children}</PopoverTrigger>

      <PopoverContent
        side="bottom"
        align="start"
        initialFocus={currentRow}
        className={cn('w-72 gap-0.5 p-1', css.quietMenu, contentClassName)}
        onMouseLeave={() => isKeptOpen && close()}
        data-testid="unified-workspace-menu"
      >
        <div className="relative">
          <button
            ref={currentRow}
            type="button"
            className={ROW_CLASS}
            aria-expanded={listed === workspace.id}
            aria-label={`${workspace.name} Home, ${workspace.summary.badge}, ${formatSafeCount(workspace.safes.length)}`}
            onMouseEnter={() => setListed(workspace.id)}
            onFocus={() => setListed(workspace.id)}
            onClick={() => pick(workspace, null)}
            data-testid="unified-current-workspace"
          >
            <ContextAvatar workspace={workspace} small />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">{workspace.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {workspace.summary.badge} · {formatSafeCount(workspace.safes.length)}
              </span>
            </span>
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </button>
          {safeListFor(workspace)}
        </div>

        <div onMouseEnter={() => setListed(null)}>
          {isWorkspace
            ? SWITCHER_PAGES.map((key) => {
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
                    <IconSlot>
                      <page.icon className={cn('size-4', css.dropdownIcon)} aria-hidden />
                    </IconSlot>
                    <span className="flex-1">{page.label}</span>
                    {link.kind === 'preview' && <span className="text-xs text-muted-foreground">Pro</span>}
                    {role === 'member' && READ_ONLY_FOR_MEMBERS.includes(key) && (
                      <span className="text-xs text-muted-foreground">View only</span>
                    )}
                  </Link>
                )
              })
            : [
                {
                  key: 'addressBook',
                  label: 'Address book',
                  icon: SHELL_PAGES.addressBook.icon,
                  href: addressBookHref,
                },
                {
                  key: 'safeAccounts',
                  label: 'Manage Safes',
                  icon: SHELL_PAGES.safeAccounts.icon,
                  href: AppRoutes.welcome.accounts,
                },
              ].map(({ key, label, icon: Icon, href }) =>
                href ? (
                  <Link key={key} href={href} className={ROW_CLASS} onClick={close} data-testid={`unified-menu-${key}`}>
                    <IconSlot>
                      <Icon className={cn('size-4', css.dropdownIcon)} aria-hidden />
                    </IconSlot>
                    <span className="flex-1">{label}</span>
                  </Link>
                ) : null,
              )}

          {scenario.plan === 'free' && (
            <Link
              href={{
                pathname: PREVIEW_ROUTE,
                query: { feature: 'plan', ...(shell.safe ? { safe: shell.safe } : {}) },
              }}
              className={cn(ROW_CLASS, 'font-semibold')}
              onClick={close}
              data-testid="unified-trial-cta"
            >
              <IconSlot>
                <Sparkles className="size-4 text-green-500" aria-hidden />
              </IconSlot>
              {role === 'admin' ? TRIAL_CTA : 'See what Pro adds'}
            </Link>
          )}
        </div>

        <Separator className="my-1" />

        <div className={cn(css.groupLabel, 'px-2 pt-1')}>Switch workspace</div>
        {workspaces
          .filter((w) => w.id !== workspace.id)
          .map((w) => (
            <div key={w.id} className="relative">
              <button
                type="button"
                className={ROW_CLASS}
                aria-expanded={listed === w.id}
                aria-label={`Open ${w.name}, ${w.summary.badge}, ${formatSafeCount(w.safes.length)}`}
                onMouseEnter={() => setListed(w.id)}
                onFocus={() => setListed(w.id)}
                onClick={() => switchTo(w)}
                data-testid={`unified-context-${w.id}`}
              >
                <ContextAvatar workspace={w} small />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{w.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{w.summary.badge}</span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground" aria-hidden>
                  {w.safes.length}
                </span>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
              {safeListFor(w)}
            </div>
          ))}
        <Link
          href={AppRoutes.welcome.createSpace}
          className={ROW_CLASS}
          onClick={close}
          onMouseEnter={() => setListed(null)}
          data-testid="unified-new-workspace"
        >
          <span className="flex size-6 shrink-0 items-center justify-center">
            <Plus className="size-4 text-muted-foreground" aria-hidden />
          </span>
          <span className="flex-1">New workspace</span>
        </Link>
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
