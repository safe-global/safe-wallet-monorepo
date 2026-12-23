import { useState } from 'react'
import { Search } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@safe-global/views/components/ui/input-group'
import { Field, FieldLabel } from '@safe-global/views/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@safe-global/views/components/ui/radio-group'
import { Typography } from '@safe-global/views/components/ui/typography'
import { DEFI_V1_COPY, formatApy } from '../copy'
import { matches } from '../shelf'
import type { Opportunity } from '../types'
import { ClassBadge, ExitCell, NetworkLogos, OpportunityMark } from './TreasuryTables'

const COPY = DEFI_V1_COPY.operations.choose

/** The asset only when the name doesn't already say it, e.g. "Kiln native staking". */
const showsAsset = (option: Opportunity) => !option.name.toLowerCase().includes(option.asset.toLowerCase())

/** One table row as a two-line radio card: name and net APY, then the tags, exit time and networks. */
const PickerRow = ({ option }: { option: Opportunity }) => (
  <FieldLabel className="group/row cursor-pointer" data-testid={`pick-${option.id}`}>
    <Field orientation="horizontal" className="items-center gap-3">
      <RadioGroupItem value={option.id} aria-label={option.name} />
      <OpportunityMark opportunity={option} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate font-medium text-foreground">{option.name}</span>
          <span className="shrink-0 text-xs font-normal text-muted-foreground">
            <span className="text-sm font-semibold tabular-nums text-foreground">{formatApy(option.apy)}</span>{' '}
            {COPY.netApy}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
          {showsAsset(option) && <Badge variant="outline">{option.asset}</Badge>}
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
      <InputGroup variant="outline">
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
