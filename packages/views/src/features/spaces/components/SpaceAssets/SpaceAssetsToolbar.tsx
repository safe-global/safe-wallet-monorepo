import { useId, type ReactElement, type ReactNode } from 'react'
import { ExternalLink, ListFilter, Settings2 } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { Switch } from '@safe-global/views/components/ui/switch'
import FilterChips from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/FilterChips'
import NetworkOptions, {
  type NetworkOptionsProps,
} from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/NetworkOptions'
import SafeOptions, {
  type SafeOptionsProps,
} from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/SafeOptions'

export type SpaceAssetsToolbarProps = {
  safe: SafeOptionsProps
  network: NetworkOptionsProps
  chips: {
    safes: { safeAddress: string; name: string }[]
    networkNames: string[]
  }
  onRemove: (filter: 'safes' | 'chainIds') => void
  onClear: () => void
  /** Rendered first, as in the queue's toolbar */
  search?: ReactNode
  /** The Safe Assets page's Manage tokens options */
  tokens?: ManageTokensProps
}

type ManageTokensProps = {
  hideDust: boolean
  onToggleHideDust: (hideDust: boolean) => void
  /** In the selected currency; the hint shows "$" as the Safe Assets page does */
  dustThreshold: number
  /** "Show all tokens"; off keeps spam out. Only where a network has a default token list */
  allTokens?: { showAll: boolean; onToggleShowAll: (showAll: boolean) => void; learnMoreHref: string }
}

const SwitchRow = ({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) => {
  const hintId = useId()

  return (
    <DropdownMenuCheckboxItem
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value)}
      closeOnClick={false}
      aria-label={label}
      aria-describedby={hint ? hintId : undefined}
      className="cursor-pointer justify-between gap-3 rounded-lg px-2 py-2.5 font-medium [&_[data-slot=dropdown-menu-checkbox-item-indicator]]:hidden"
    >
      <span className="flex flex-col">
        {label}
        {hint && (
          <span id={hintId} className="text-xs font-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
      <Switch size="sm" checked={checked} tabIndex={-1} aria-hidden className="pointer-events-none" />
    </DropdownMenuCheckboxItem>
  )
}

const ManageTokens = ({ hideDust, onToggleHideDust, dustThreshold, allTokens }: ManageTokensProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          variant="outline"
          className="ml-auto"
          aria-label="Manage tokens"
          data-testid="space-assets-manage-tokens"
        />
      }
    >
      <Settings2 />
      <span className="hidden sm:inline">Manage tokens</span>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-[min(100vw-2rem,280px)] p-1.5">
      {allTokens && (
        <SwitchRow label="Show all tokens" checked={allTokens.showAll} onCheckedChange={allTokens.onToggleShowAll} />
      )}
      <SwitchRow
        label="Hide small balances"
        hint={`Hide tokens with a value less than $${dustThreshold}`}
        checked={hideDust}
        onCheckedChange={onToggleHideDust}
      />
      {allTokens && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            render={<a href={allTokens.learnMoreHref} target="_blank" rel="noopener noreferrer" />}
            className="cursor-pointer rounded-lg px-2 text-muted-foreground"
          >
            Learn more about default tokens
            <ExternalLink className="ml-auto" />
          </DropdownMenuItem>
        </>
      )}
    </DropdownMenuContent>
  </DropdownMenu>
)

/** The queue's toolbar for the assets: search and the Safe account and Network filters, then the chips */
const SpaceAssetsToolbar = ({
  safe,
  network,
  chips,
  onRemove,
  onClear,
  search,
  tokens,
}: SpaceAssetsToolbarProps): ReactElement => (
  <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2">
      {search}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          <ListFilter />
          Filter
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-44">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Safe account</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-64">
              <SafeOptions {...safe} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Network</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-56">
              <NetworkOptions {...network} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
      {tokens && <ManageTokens {...tokens} />}
    </div>
    <FilterChips
      safes={chips.safes}
      networkNames={chips.networkNames}
      statuses={[]}
      signerNames={[]}
      onRemove={(filter) => {
        if (filter === 'safes' || filter === 'chainIds') {
          onRemove(filter)
        }
      }}
      onClear={onClear}
    />
  </div>
)

export default SpaceAssetsToolbar
