import type { ReactElement } from 'react'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@safe-global/views/components/ui/select'
import { Typography } from '@safe-global/views/components/ui/typography'

import type { ReportCurrencyOption } from '../types'

export const ReportsHeader = ({
  currency,
  currencies,
  onCurrencyChange,
}: {
  currency?: string
  currencies: ReportCurrencyOption[]
  onCurrencyChange: (currency: string) => void
}): ReactElement => (
  <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex flex-col gap-3">
      <Typography variant="h2" className="font-bold leading-[1] tracking-tight">
        Reports
      </Typography>
      {currency && (
        <Typography variant="paragraph-small" color="muted">
          Month-end prices are taken at midnight UTC.
        </Typography>
      )}
    </div>
    {currency && (
      <Select items={currencies} value={currency} onValueChange={(value) => value && onCurrencyChange(value)}>
        <SelectTrigger size="lg" aria-label="Currency">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {currencies.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )}
  </div>
)
