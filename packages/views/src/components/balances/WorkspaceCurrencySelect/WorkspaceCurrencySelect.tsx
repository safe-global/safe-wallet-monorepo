import type { ReactElement } from 'react'
import { Select, SelectTrigger, SelectValue } from '@safe-global/views/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'

export const WORKSPACE_CURRENCY_HINT = 'An admin changes the currency in Workspace settings.'

/** The Workspace currency, read only: it applies to every member, so a member's own choice would change nothing. */
export const WorkspaceCurrencySelect = ({ currency }: { currency: string }): ReactElement => (
  <Tooltip>
    <TooltipTrigger
      render={
        <span>
          <Select value={currency} disabled>
            <SelectTrigger
              data-testid="currency-selector"
              id="currency"
              variant="outline"
              size="sm"
              className="min-w-[72px]"
              aria-describedby="workspace-currency-hint"
            >
              <SelectValue>{currency}</SelectValue>
            </SelectTrigger>
          </Select>
          <span id="workspace-currency-hint" className="sr-only">
            {WORKSPACE_CURRENCY_HINT}
          </span>
        </span>
      }
    />
    <TooltipContent>{WORKSPACE_CURRENCY_HINT}</TooltipContent>
  </Tooltip>
)
