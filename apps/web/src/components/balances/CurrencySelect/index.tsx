import type { ReactElement } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@safe-global/views/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { useAppDispatch, useAppSelector } from '@/store'
import { selectCurrency, setCurrency } from '@/store/settingsSlice'
import useCurrencies from './useCurrencies'
import { useWorkspaceCurrency } from '@/hooks/useCurrency'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { trackEvent } from '@/services/analytics'
import { ASSETS_EVENTS } from '@/services/analytics/events/assets'

export const WORKSPACE_CURRENCY_HINT = 'An admin changes the currency in Workspace settings.'

const TRIGGER_CLASS = 'min-w-[72px]'

// Inside a Workspace its currency applies to every member, so the user's own setting would change nothing
const WorkspaceCurrencySelect = ({ currency }: { currency: string }): ReactElement => (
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
              className={TRIGGER_CLASS}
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

const CurrencySelect = (): ReactElement => {
  const currency = useAppSelector(selectCurrency)
  const workspace = useWorkspaceCurrency()
  const isWorkspaceCurrencyKnown = useHasFeature(FEATURES.WORKSPACE_REPORTS) === true
  const dispatch = useAppDispatch()
  const fiatCurrencies = useCurrencies() || [currency.toUpperCase()]

  const handleChange = (value: string | null) => {
    if (value == null) return

    trackEvent({ ...ASSETS_EVENTS.CHANGE_CURRENCY, label: value.toUpperCase() })

    dispatch(setCurrency(value.toLowerCase()))
  }

  const handleOpenChange = (open: boolean) => {
    trackEvent({ ...ASSETS_EVENTS.CURRENCY_MENU, label: open ? 'Open' : 'Close' })
  }

  if (workspace.applies && isWorkspaceCurrencyKnown) {
    return <WorkspaceCurrencySelect currency={workspace.currency?.toUpperCase() ?? ''} />
  }

  return (
    <Select value={currency.toUpperCase()} onValueChange={handleChange} onOpenChange={handleOpenChange}>
      {/* Matches the ManageTokensButton (outline, sm) it shares the assets toolbar row with */}
      <SelectTrigger
        data-testid="currency-selector"
        id="currency"
        variant="outline"
        size="sm"
        className={TRIGGER_CLASS}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        align="end"
        side="bottom"
        sideOffset={8}
        alignItemWithTrigger={false}
        className="max-h-80 min-w-[140px]"
      >
        {fiatCurrencies.map((item) => (
          <SelectItem
            data-testid="currency-item"
            key={item}
            value={item}
            className="min-h-10 rounded-lg px-3 py-2.5 pr-9 text-sm focus:bg-muted data-[highlighted]:bg-muted"
          >
            {item.toUpperCase()}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default CurrencySelect
