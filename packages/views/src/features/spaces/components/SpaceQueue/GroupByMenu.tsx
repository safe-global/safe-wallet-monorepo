import type { ReactElement, ReactNode } from 'react'
import { Rows3 } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'

export type GroupByOption<Value extends string> = { value: Value; label: string; hint: string }

export type GroupByMenuProps<Value extends string> = {
  options: Array<GroupByOption<Value>>
  value: Value
  onChange: (value: Value) => void
  /** What the menu chooses, when it is not the grouping */
  label?: string
  icon?: ReactNode
}

/** A toolbar's Group by menu: the choice in use on the button, and a line on what each option does */
const GroupByMenu = <Value extends string>({
  options,
  value,
  onChange,
  label = 'Group by',
  icon = <Rows3 />,
}: GroupByMenuProps<Value>): ReactElement => {
  const selected = options.find((option) => option.value === value) ?? options[0]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" aria-label={`${label} ${selected.label}`} />}>
        {icon}
        {label}: {selected.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Value)}>
            {options.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                <span className="flex flex-col">
                  {option.label}
                  <span className="text-xs text-muted-foreground">{option.hint}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default GroupByMenu
