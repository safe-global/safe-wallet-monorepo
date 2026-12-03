import { useState } from 'react'
import { toast } from 'sonner'

import type { CurrencySectionProps } from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection'

import { buildSnapshot, currencyAt, dayText, findCurrency, reportPoints, totalValue } from '../reportSnapshots'
import { formatMoney } from '../reportView'
import {
  SAMPLE_CURRENCIES,
  SAMPLE_MONTH_END_COUNT,
  SAMPLE_SAFES,
  SAMPLE_TODAY,
  type SampleCurrencyChange,
} from '../sampleData'

const CURRENCY_OPTIONS = SAMPLE_CURRENCIES.map(({ code, name }) => ({ value: code, label: `${code} · ${name}` }))
const SAVE_ERROR = 'The currency could not be changed. Nothing was saved. Try again.'

export type CurrencySettingsScenario = {
  isAdmin: boolean
  history: SampleCurrencyChange[]
  load: 'ready' | 'loading'
  saveOutcome: 'saved' | 'failed'
  pendingCode?: string
  isConfirming?: boolean
}

const points = reportPoints(SAMPLE_TODAY, SAMPLE_MONTH_END_COUNT)
const monthEnds = points.filter((point) => !point.isNow)
const nowTotal = (code: string): string =>
  formatMoney(totalValue(buildSnapshot(points[0], SAMPLE_SAFES, findCurrency(code))), findCurrency(code))
const option = (code: string): string => `${code} · ${findCurrency(code).name}`

const toHistory = (history: SampleCurrencyChange[]): CurrencySectionProps['history'] => {
  if (history.length < 2) return []
  return history
    .map((change, index) => {
      const isCurrent = index === history.length - 1
      const locked = monthEnds.filter((point) => currencyAt(point, history).code === change.code).length
      return {
        id: `${change.from}|${change.code}`,
        code: change.code,
        period: isCurrent ? `Since ${dayText(change.from)}` : `Until ${dayText(history[index + 1].from)}`,
        lockedMonthEnds: !isCurrent && locked > 0 ? `${locked} month end${locked === 1 ? '' : 's'} locked` : undefined,
        isCurrent,
      }
    })
    .reverse()
}

/** Adds the change to the history; a second change on the same day replaces the first. */
const withChange = (history: SampleCurrencyChange[], code: string): SampleCurrencyChange[] => {
  const last = history.at(-1)
  if (last?.from !== SAMPLE_TODAY) return [...history, { from: SAMPLE_TODAY, code }]
  const earlier = history.slice(0, -1)
  return earlier.at(-1)?.code === code ? earlier : [...earlier, { from: SAMPLE_TODAY, code }]
}

export const useWorkspaceCurrency = (scenario: CurrencySettingsScenario): CurrencySectionProps => {
  const [history, setHistory] = useState(scenario.history)
  const [pending, setPending] = useState(scenario.pendingCode)
  const [isConfirming, setIsConfirming] = useState(scenario.isConfirming ?? false)
  const [saveError, setSaveError] = useState<string>()

  const current = history.at(-1)?.code ?? 'USD'
  const selected = pending ?? current
  const isChanged = selected !== current

  const close = () => {
    setIsConfirming(false)
    setSaveError(undefined)
  }

  return {
    isLoading: scenario.load === 'loading',
    canEdit: scenario.isAdmin,
    currencies: CURRENCY_OPTIONS,
    selected,
    currentLabel: option(current),
    previewLabel: isChanged ? `Total balance in ${selected}` : 'Total balance today',
    preview: nowTotal(selected),
    isPreviewChanged: isChanged,
    history: toHistory(history),
    isChanged,
    confirmation: isConfirming
      ? {
          title: `Change currency to ${selected}?`,
          transition: `${option(current)} → ${option(selected)}`,
          safeAccounts: `All ${SAMPLE_SAFES.length} Safe accounts show balances in ${selected}, for every member.`,
          reports: `Reports use ${selected} for Now and for future month ends.`,
          pastMonthEnds: `${monthEnds.length} past month ends stay in ${history.length > 1 ? 'their currency' : current}.`,
          error: saveError,
        }
      : undefined,
    onSelect: setPending,
    onCancel: () => setPending(undefined),
    onSave: () => setIsConfirming(true),
    onCloseConfirmation: close,
    onConfirm: () => {
      if (scenario.saveOutcome === 'failed') {
        setSaveError(SAVE_ERROR)
        return
      }
      setHistory(withChange(history, selected))
      setPending(undefined)
      close()
      toast(`Workspace currency is now ${selected}`)
    },
  }
}
