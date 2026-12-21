import { useState } from 'react'
import { LayoutGrid, List, Plus, Search, X } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { ButtonGroup } from '@safe-global/views/components/ui/button-group'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@safe-global/views/components/ui/input-group'
import { Toggle } from '@safe-global/views/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import type { Job } from '../catalogue'
import type { AppsView } from '../context'
import { APPS_V1_COPY } from '../copy'

const COPY = APPS_V1_COPY
const VIEWS = [
  { value: 'grid', icon: LayoutGrid },
  { value: 'table', icon: List },
] as const

type FilterProps = {
  purposes: Job[]
  purpose: Job | null
  onPurpose: (value: Job | null) => void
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

const FilterToggle = ({
  pressed,
  onPress,
  label,
  testId,
}: {
  pressed: boolean
  onPress: () => void
  label: string
  testId: string
}) => (
  <Toggle variant="chip" size="sm" className="px-3" pressed={pressed} onPressedChange={onPress} data-testid={testId}>
    {label}
  </Toggle>
)

const PurposeChips = ({ purposes, purpose, onPurpose, batchOnly, onBatchOnly }: FilterProps) => (
  <div
    className="flex flex-wrap items-center gap-2"
    role="group"
    aria-label={COPY.purposesLabel}
    data-testid="apps-purposes"
  >
    <FilterToggle
      pressed={purpose === null}
      onPress={() => onPurpose(null)}
      label={COPY.allPurposes}
      testId="purpose-all"
    />
    {purposes.map((job) => (
      <FilterToggle
        key={job}
        pressed={purpose === job}
        onPress={() => onPurpose(purpose === job ? null : job)}
        label={COPY.jobs[job]}
        testId={`purpose-${job}`}
      />
    ))}
    <span className="mx-1 h-5 w-px bg-border" aria-hidden />
    <FilterToggle
      pressed={batchOnly}
      onPress={() => onBatchOnly(!batchOnly)}
      label={COPY.batch}
      testId="apps-batch-only"
    />
  </div>
)

export const AppsToolbar = ({
  onQuery,
  view,
  onView,
  onNew,
  showFilters = true,
  ...filters
}: FilterProps & {
  onQuery: (value: string) => void
  view: AppsView
  onView: (value: AppsView) => void
  onNew: () => void
  showFilters?: boolean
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
        <Tooltip delay={150}>
          <TooltipTrigger render={<Button size="action" onClick={onNew} data-testid="add-custom-app" />}>
            <Plus />
            {COPY.new}
          </TooltipTrigger>
          <TooltipContent>{COPY.addCustom}</TooltipContent>
        </Tooltip>
      </div>
    </div>
    {showFilters && <PurposeChips {...filters} />}
  </div>
)
