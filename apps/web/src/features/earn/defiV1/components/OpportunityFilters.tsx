import { ListFilter } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Chip } from '@safe-global/views/components/ui/chip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import FilterOptionItem from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/FilterOptionItem'
import { DEFI_V1_COPY } from '../copy'
import { activeFilterCount, NO_FILTERS, type ListFilters } from '../shelf'
import { useIsMilestoneOne } from '../context'
import type { AssetType } from '../types'

const COPY = DEFI_V1_COPY.toolbar
const MAX_CHIP_VALUES = 2

type Option<T extends string> = { value: T; label: string; count: number }
type ListKey = 'types' | 'assets' | 'chains'

export type FilterOptions = {
  safes?: Option<string>[]
  types: Option<AssetType>[]
  assets: Option<string>[]
  chains: Option<string>[]
}

type Props = {
  options: FilterOptions
  filters: ListFilters
  onFilters: (filters: ListFilters) => void
  safes: string[]
  onSafes: (safes: string[]) => void
}

const toggle = <T,>(values: T[], value: T) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value]

const Options = <T extends string>({
  options,
  checked,
  onToggle,
}: {
  options: Option<T>[]
  checked: T[]
  onToggle: (value: T) => void
}) =>
  options.map(({ value, label, count }) => (
    <FilterOptionItem
      key={value}
      label={label}
      count={count}
      checked={checked.includes(value)}
      onToggle={() => onToggle(value)}
    />
  ))

/** The Filter menu, one submenu per filter, matching the pending transactions filters. */
export const OpportunityFilterMenu = ({ options, filters, onFilters, safes, onSafes }: Props) => {
  const lists: ListKey[] = ['types', 'assets', 'chains']
  const showKyc = !useIsMilestoneOne()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" data-testid="filter" />}>
        <ListFilter />
        {COPY.filter}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {options.safes && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{COPY.filterBy.safes}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-56">
              <Options options={options.safes} checked={safes} onToggle={(value) => onSafes(toggle(safes, value))} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {lists.map((key) => (
          <DropdownMenuSub key={key}>
            <DropdownMenuSubTrigger>{COPY.filterBy[key]}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-56">
              <Options<string>
                options={options[key]}
                checked={filters[key]}
                onToggle={(value) => onFilters({ ...filters, [key]: toggle<string>(filters[key], value) })}
              />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ))}
        <DropdownMenuSeparator />
        <FilterOptionItem
          label={COPY.sameDay}
          checked={filters.sameDay}
          onToggle={() => onFilters({ ...filters, sameDay: !filters.sameDay })}
        />
        {showKyc && (
          <FilterOptionItem
            label={COPY.openOnly}
            checked={filters.openOnly}
            onToggle={() => onFilters({ ...filters, openOnly: !filters.openOnly })}
          />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const FilterChip = ({ label, values, onDelete }: { label?: string; values: string[]; onDelete: () => void }) => {
  const shown = values.slice(0, MAX_CHIP_VALUES)
  const hidden = values.length - shown.length
  return (
    <Chip variant="filter" size="xl" onDelete={onDelete}>
      {label && <span className="text-muted-foreground">{label}:</span>}
      {shown.join(', ')}
      {hidden > 0 && ` +${hidden}`}
    </Chip>
  )
}

/** One chip per filter in use and a button clearing them all. */
export const OpportunityFilterChips = ({ options, filters, onFilters, safes, onSafes }: Props) => {
  if (activeFilterCount(filters) + safes.length === 0) {
    return null
  }
  const labelOf = (key: ListKey, value: string) => options[key].find((option) => option.value === value)?.label ?? value
  const lists: ListKey[] = ['types', 'assets', 'chains']
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="filter-chips">
      {safes.length > 0 && (
        <FilterChip
          label={COPY.chip.safes}
          values={safes.map((value) => options.safes?.find((option) => option.value === value)?.label ?? value)}
          onDelete={() => onSafes([])}
        />
      )}
      {lists.map(
        (key) =>
          filters[key].length > 0 && (
            <FilterChip
              key={key}
              label={COPY.chip[key]}
              values={filters[key].map((value) => labelOf(key, value))}
              onDelete={() => onFilters({ ...filters, [key]: [] })}
            />
          ),
      )}
      {filters.sameDay && (
        <FilterChip values={[COPY.sameDay]} onDelete={() => onFilters({ ...filters, sameDay: false })} />
      )}
      {filters.openOnly && (
        <FilterChip values={[COPY.openOnly]} onDelete={() => onFilters({ ...filters, openOnly: false })} />
      )}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          onFilters(NO_FILTERS)
          onSafes([])
        }}
      >
        {COPY.clear}
      </Button>
    </div>
  )
}
