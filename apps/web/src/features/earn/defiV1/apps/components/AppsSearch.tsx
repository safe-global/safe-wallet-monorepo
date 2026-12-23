import { useState } from 'react'
import { Search, X } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@safe-global/views/components/ui/input-group'
import { APPS_V1_COPY } from '../copy'

const COPY = APPS_V1_COPY

export const AppsSearch = ({ onChange }: { onChange: (value: string) => void }) => {
  const [value, setValue] = useState('')
  const update = (next: string) => {
    setValue(next)
    onChange(next)
  }
  return (
    <InputGroup variant="search" data-testid="apps-toolbar">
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
