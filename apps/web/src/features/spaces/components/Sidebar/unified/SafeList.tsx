import { useState, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { cn } from '@safe-global/views/utils/cn'
import { Check, Layers2, Pin, PinOff, Plus, TriangleAlert } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { SearchInput } from '@safe-global/views/components/ui/search-input'
import { AppRoutes } from '@/config/routes'
import ChainIndicator from '@/components/common/ChainIndicator'
import { getSafeAddress, getSafeSwitcherDetails, orderByPins, type MockWorkspace } from './fixtures'
import { useScenario } from './scenario'
import { SHELL_PAGES } from './shellPages'
import { useShell } from './useShell'

export const MENU_ROW_CLASS =
  'flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-hidden hover:bg-muted focus-visible:bg-muted'

/** Lets the search find a Safe by its network. */
const NETWORK_NAMES: Record<string, string> = {
  '1': 'ethereum',
  '10': 'optimism',
  '8453': 'base',
  '42161': 'arbitrum',
  '11155111': 'sepolia',
}

/** The same icon as Manage Safes in the workspace menu. */
const ManageIcon = SHELL_PAGES.safeAccounts.icon

const FOOTER_LINK_CLASS =
  'flex flex-1 items-center justify-center gap-1.5 rounded-sm px-2 py-1.5 text-xs text-muted-foreground outline-hidden hover:bg-muted hover:text-foreground focus-visible:bg-muted'

type SafeListProps = {
  workspace: MockWorkspace
  /** The picked Safe, `null` for All Safes, or undefined when this workspace isn't the open one. */
  selected?: string | null
  /** A Workspace always has All Safes; My accounts has it once there are several Safes. */
  hasAllSafes: boolean
  onPick: (safe: string | null) => void
  autoFocus?: boolean
}

/** More of the address than elsewhere, `0x33C4a1d2…b2905c`, now the list has the room. */
const longerAddress = (safe: string): string => {
  const address = getSafeAddress(safe)
  return `${address.slice(0, 10)}…${address.slice(-6)}`
}

const Row = ({
  isSelected,
  onClick,
  testId,
  action,
  children,
}: {
  isSelected: boolean
  onClick: () => void
  testId: string
  /** A second control on the row, beside the main button rather than inside it. */
  action?: ReactNode
  children: ReactNode
}): ReactElement => (
  <li className="group/row relative">
    {action}
    <button
      type="button"
      className={cn(MENU_ROW_CLASS, action && 'pr-9')}
      aria-current={isSelected || undefined}
      onClick={onClick}
      data-testid={testId}
      data-safe-row
    >
      {children}
      {isSelected && <Check className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
    </button>
  </li>
)

/** Up and down move between the search field and the rows, so the list works without a mouse. */
const moveFocus = (event: KeyboardEvent<HTMLElement>) => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const list = event.currentTarget.closest('[data-safe-list]')
  if (!list) return
  const stops = [
    list.querySelector<HTMLElement>('input'),
    ...list.querySelectorAll<HTMLElement>('[data-safe-row]'),
  ].filter((el): el is HTMLElement => !!el)
  const index = stops.indexOf(document.activeElement as HTMLElement)
  const next = stops[index + (event.key === 'ArrowDown' ? 1 : -1)]
  if (!next) return
  event.preventDefault()
  next.focus()
}

/**
 * The quick way to another Safe: search, pinned Safes first, and what waits on each one.
 * Choosing which Safes are trusted stays in Manage Safes, linked from the footer.
 */
export const SafeList = ({
  workspace,
  selected,
  hasAllSafes,
  onPick,
  autoFocus = false,
}: SafeListProps): ReactElement => {
  const [search, setSearch] = useState('')
  const [{ pinnedSafes }, update] = useScenario()
  const togglePin = (safe: string) =>
    update({
      pinnedSafes: pinnedSafes.includes(safe) ? pinnedSafes.filter((p) => p !== safe) : [...pinnedSafes, safe],
    })
  const shell = useShell()
  const isPersonal = workspace.context === 'accounts'
  const query = search.trim().toLowerCase()
  const safes = orderByPins(workspace.safes, pinnedSafes).filter((s) => {
    if (!query) return true
    const networks = getSafeSwitcherDetails(s, isPersonal).chainIds.map((id) => NETWORK_NAMES[id] ?? '')
    return `${s.name} ${s.safe} ${networks.join(' ')}`.toLowerCase().includes(query)
  })
  const showAllSafes = hasAllSafes && (!query || 'all safes'.includes(query))
  const manageLink = shell.getLink('safeAccounts')
  const manageHref = isPersonal || manageLink.kind === 'pickSafe' ? AppRoutes.welcome.accounts : manageLink.href

  return (
    <div className="flex flex-col gap-1" data-testid={`unified-safe-list-${workspace.context}`} data-safe-list>
      <SearchInput
        inputSize="sm"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onClear={() => setSearch('')}
        onKeyDown={moveFocus}
        placeholder="Search Safes"
        aria-label={`Search Safes in ${workspace.name}`}
        autoFocus={autoFocus}
        autoComplete="off"
      />
      <ul
        className="flex max-h-72 flex-col overflow-y-auto"
        aria-label={`Safes in ${workspace.name}`}
        onKeyDown={moveFocus}
      >
        {showAllSafes && (
          <Row isSelected={selected === null} onClick={() => onPick(null)} testId="unified-safe-all">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted">
              <Layers2 className="size-3.5" aria-hidden />
            </span>
            <span className="flex-1 font-medium">All Safes</span>
            <span className="text-xs tabular-nums text-muted-foreground">{workspace.safes.length}</span>
          </Row>
        )}
        {safes.map((s) => {
          const details = getSafeSwitcherDetails(s, isPersonal)
          const isPinned = pinnedSafes.includes(s.safe)
          return (
            <Row
              key={s.safe}
              isSelected={selected?.toLowerCase() === s.safe.toLowerCase()}
              onClick={() => onPick(s.safe)}
              testId="unified-safe-row"
              action={
                <button
                  type="button"
                  className={cn(
                    'absolute top-1/2 right-2 z-10 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md bg-popover text-muted-foreground hover:text-foreground',
                    'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100',
                  )}
                  aria-label={isPinned ? `Unpin ${s.name} from the sidebar` : `Pin ${s.name} to the sidebar`}
                  aria-pressed={isPinned}
                  title={isPinned ? 'Unpin from the sidebar' : 'Pin to the sidebar'}
                  onClick={() => togglePin(s.safe)}
                  data-testid="unified-safe-list-pin"
                >
                  {isPinned ? <PinOff className="size-3.5" aria-hidden /> : <Pin className="size-3.5" aria-hidden />}
                </button>
              }
            >
              <span className="shrink-0">
                <Identicon address={getSafeAddress(s.safe)} size={24} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 items-center gap-1">
                  <span className="truncate font-medium">{s.name}</span>
                  {isPinned && <Pin className="size-3 shrink-0 rotate-45 text-muted-foreground" aria-label="Pinned" />}
                  {details.isUnverified && (
                    <TriangleAlert
                      className="size-3.5 shrink-0 text-warning-strong"
                      aria-label="Not verified yet. Check it in Manage Safes"
                    />
                  )}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-mono text-xs text-muted-foreground">{longerAddress(s.safe)}</span>
                  <span className="flex shrink-0 -space-x-1" aria-label={`${details.chainIds.length} networks`}>
                    {details.chainIds.map((chainId) => (
                      <ChainIndicator key={chainId} chainId={chainId} onlyLogo imageSize={12} showUnknown={false} />
                    ))}
                  </span>
                </span>
              </span>
              {details.pending > 0 && (
                <Badge variant="secondary" size="sm" className="shrink-0">
                  {details.pending} to sign
                </Badge>
              )}
            </Row>
          )
        })}
      </ul>
      {!showAllSafes && safes.length === 0 && (
        <p className="px-2 py-3 text-sm text-muted-foreground" role="status">
          No Safes match.
        </p>
      )}
      <div className="flex gap-1 border-t border-border pt-1">
        <Link href={manageHref} className={FOOTER_LINK_CLASS} data-testid="unified-safe-list-manage">
          <ManageIcon className="size-3.5" aria-hidden />
          Manage Safes
        </Link>
        <Link href={AppRoutes.newSafe.load} className={FOOTER_LINK_CLASS} data-testid="unified-safe-list-add">
          <Plus className="size-3.5" aria-hidden />
          Add Safe
        </Link>
      </div>
    </div>
  )
}
