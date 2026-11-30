import { useState } from 'react'

import type { ReportsPageProps } from '@safe-global/views/features/spaces/components/Reports/ReportsPage'

import { SAMPLE_CURRENCIES, SAMPLE_DEFAULT_CURRENCY, type SampleCurrency } from '../sampleData'

const CURRENCY_OPTIONS = SAMPLE_CURRENCIES.map(({ code, name }) => ({ value: code, label: `${code} · ${name}` }))

type ReportCurrency = Pick<ReportsPageProps, 'currency' | 'currencies' | 'onCurrencyChange'> & {
  selected: SampleCurrency
}

export const useReportCurrency = (): ReportCurrency => {
  const [code, setCode] = useState(SAMPLE_DEFAULT_CURRENCY.code)

  return {
    // An unknown code falls back to the default instead of failing the page.
    selected: SAMPLE_CURRENCIES.find((currency) => currency.code === code) ?? SAMPLE_DEFAULT_CURRENCY,
    currency: code,
    currencies: CURRENCY_OPTIONS,
    onCurrencyChange: setCode,
  }
}
