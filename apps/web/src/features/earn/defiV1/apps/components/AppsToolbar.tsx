import { useState } from 'react'
import { LayoutGrid, List, ListFilter, Plus, Rows3, Search, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { ButtonGroup } from '@safe-global/views/components/ui/button-group'
import { Chip } from '@safe-global/views/components/ui/chip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@safe-global/views/components/ui/input-group'
import { Toggle } from '@safe-global/views/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import FilterOptionItem, {
  NoFilterOptions,
} from '@safe-global/views/features/spaces/components/SpaceQueue/QueueFilters/FilterOptionItem'
import type { AppsGroupBy } from '../catalogue'
import type { AppsView } from '../context'
import { APPS_V1_COPY } from '../copy'

const COPY = APPS_V1_COPY
const GROUP_OPTIONS = Object.keys(COPY.groupByOption) as AppsGroupBy[]
const VIEWS = [
  { value: 'grid', icon: LayoutGrid },
  { value: 'table', icon: List },
] as const
const MAX_CHIP_VALUES = 2

export type CategoryOption = { value: string; count: number }

type FilterProps = {
  categories: CategoryOption[]
  selectedCategories: string[]
  onCategories: (value: string[]) => void
  batchOnly: boolean
  onBatchOnly: (value: boolean) => void
}

const SearchInput = ({ onChange }: { onChange: (value: string) => void }) => {
  const [value, setValue] = useState('')
  const update = (next: string) => {
    setValue(next)
    onChange(next)
  }
  return (
    <InputGroup variant="search" className="min-w-48 flex-1 @max-[640px]:basis-full">
      <InputGroupAddon align="inline-start">
        <Search className="size-4" />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={COPY.searchLabel}
        placeholder={COPY.searchPlaceholder}
        autoComplete="off"
        value={value}
        maxLength={100}
        onChange={(event) => update(event.target.value)}
        data-testid="apps-search"
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton variant="ghost" size="icon-xs" aria-label="Clear search" onClick={() => update('')}>
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}

const FilterMenu = ({ categories, selectedCategories, onCategories, batchOnly, onBatchOnly }: FilterProps) => {
  const toggle = (category: string) =>
    onCategories(
      selectedCategories.includes(category)
        ? selectedCategories.filter((item) => item !== category)
        : [...selectedCategories, category],
    )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" data-testid="apps-filters" />}>
        <ListFilter />
        {COPY.filter}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>{COPY.category}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-96 min-w-56 overflow-y-auto">
            {categories.length === 0 && <NoFilterOptions>{COPY.noCategories}</NoFilterOptions>}
            {categories.map(({ value, count }) => (
              <FilterOptionItem
                key={value}
                label={value}
                count={count}
                checked={selectedCategories.includes(value)}
                onToggle={() => toggle(value)}
              />
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <FilterOptionItem label={COPY.batch} checked={batchOnly} onToggle={() => onBatchOnly(!batchOnly)} />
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

const FilterChips = ({ selectedCategories, onCategories, batchOnly, onBatchOnly }: FilterProps) => {
  if (selectedCategories.length === 0 && !batchOnly) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="apps-filter-chips">
      {selectedCategories.length > 0 && (
        <FilterChip label={COPY.category} values={selectedCategories} onDelete={() => onCategories([])} />
      )}
      {batchOnly && <FilterChip values={[COPY.batch]} onDelete={() => onBatchOnly(false)} />}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          onCategories([])
          onBatchOnly(false)
        }}
      >
        {COPY.clear}
      </Button>
    </div>
  )
}

export const AppsToolbar = ({
  onQuery,
  groupBy,
  onGroupBy,
  view,
  onView,
  onNew,
  showGroupBy = true,
  ...filters
}: FilterProps & {
  onQuery: (value: string) => void
  groupBy: AppsGroupBy
  onGroupBy: (value: AppsGroupBy) => void
  view: AppsView
  onView: (value: AppsView) => void
  onNew: () => void
  showGroupBy?: boolean
}) => (
  <div className="@container flex flex-col gap-3" data-testid="apps-toolbar">
    <div className="flex flex-wrap items-center gap-3">
      <SearchInput onChange={onQuery} />
      <div className="flex flex-wrap items-center gap-2">
        <ButtonGroup data-testid="apps-view-toggle">
          {VIEWS.map(({ value, icon: Icon }) => (
            <Toggle
              key={value}
              variant="outline"
              pressed={view === value}
              onPressedChange={() => onView(value)}
              aria-label={COPY.view[value]}
              data-testid={`apps-view-${value}`}
            >
              <Icon />
            </Toggle>
          ))}
        </ButtonGroup>
        {showGroupBy && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" data-testid="apps-group-by" />}>
              <Rows3 />
              {`${COPY.groupBy}: ${COPY.groupByOption[groupBy]}`}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{COPY.groupBy}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={groupBy} onValueChange={(value) => onGroupBy(value as AppsGroupBy)}>
                  {GROUP_OPTIONS.map((option) => (
                    <DropdownMenuRadioItem key={option} value={option}>
                      {COPY.groupByOption[option]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <FilterMenu {...filters} />
        <Tooltip delay={150}>
          <TooltipTrigger render={<Button size="action" onClick={onNew} data-testid="add-custom-app" />}>
            <Plus />
            {COPY.new}
          </TooltipTrigger>
          <TooltipContent>{COPY.addCustom}</TooltipContent>
        </Tooltip>
      </div>
    </div>
    <FilterChips {...filters} />
  </div>
)
