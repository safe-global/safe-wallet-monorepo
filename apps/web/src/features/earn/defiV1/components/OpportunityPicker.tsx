import { useState } from 'react'
import { Search } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@safe-global/views/components/ui/input-group'
import { Field, FieldLabel } from '@safe-global/views/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@safe-global/views/components/ui/radio-group'
import { Typography } from '@safe-global/views/components/ui/typography'
import { DEFI_V1_COPY, formatApy } from '../copy'
import { matches } from '../shelf'
import type { Opportunity } from '../types'
import { ClassBadge, ExitCell, NetworkLogos, OpportunityMark } from './TreasuryTables'

const COPY = DEFI_V1_COPY.operations.choose

/** One table row as a radio card: who and what on top, then strategy, exit time and networks. */
const PickerRow = ({ option }: { option: Opportunity }) => (
  <FieldLabel className="group/row cursor-pointer" data-testid={`pick-${option.id}`}>
    <Field orientation="horizontal" className="items-center gap-3">
      <RadioGroupItem value={option.id} aria-label={option.name} />
      <OpportunityMark opportunity={option} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{option.name}</span>
            <span className="truncate text-xs font-normal text-muted-foreground">
              <span className="font-medium text-foreground">{option.asset}</span> · {option.runBy}
            </span>
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span className="font-semibold tabular-nums text-foreground">{formatApy(option.apy)}</span>
            <span className="text-xs font-normal text-muted-foreground">{COPY.netApy}</span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-normal text-muted-foreground">
          <ClassBadge type={option.type} />
          <ExitCell opportunity={option} />
          <span className="ml-auto">
            <NetworkLogos chains={option.chains} />
          </span>
        </div>
      </div>
    </Field>
  </FieldLabel>
)

/** Searchable list of opportunities; nothing is picked until the user picks. */
export const OpportunityPicker = ({
  options,
  value,
  onChange,
}: {
  options: Opportunity[]
  value: string | undefined
  onChange: (id: string) => void
}) => {
  const [search, setSearch] = useState('')
  const shown = options.filter((item) => matches(item, search))
  return (
    <div className="flex flex-col gap-3" data-testid="opportunity-picker">
      <InputGroup variant="search">
        <InputGroupAddon align="inline-start">
          <Search className="size-4" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={COPY.search}
          placeholder={COPY.search}
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
        />
      </InputGroup>
      {shown.length === 0 ? (
        <Typography variant="paragraph-small" color="muted" className="py-6 text-center">
          {COPY.empty}
        </Typography>
      ) : (
        <RadioGroup
          aria-label={DEFI_V1_COPY.operations.investment}
          value={value ?? ''}
          onValueChange={(next) => onChange(String(next))}
          className="gap-2"
        >
          {shown.map((option) => (
            <PickerRow key={option.id} option={option} />
          ))}
        </RadioGroup>
      )}
    </div>
  )
}
