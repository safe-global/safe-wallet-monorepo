import type { BreakdownView } from '@safe-global/views/features/spaces/components/Reports/types'

import { SAMPLE_CURRENCY_HISTORY, SAMPLE_MONTH_END_COUNT, type SampleCurrencyChange } from './sampleData'

/** One Storybook state of the Reports page. Every field has a default, so a story sets only what differs. */
export type ReportsScenario = {
  isAdmin: boolean
  plan: 'active' | 'trialEnding' | 'locked'
  hasSafeAccounts: boolean
  monthEndCount: number
  currencyHistory: SampleCurrencyChange[]
  load: 'ready' | 'loading' | 'failed'
  hasUnreadSafeAccount: boolean
  exportOutcome: 'ready' | 'failed' | 'limitReached'
  /** A row whose export stays in progress. */
  exportingRowId?: string
  /** A row whose breakdown stays loading. */
  loadingRowId?: string
  openRowId?: string
  breakdownView: BreakdownView
  openSafeLineIds: string[]
}

export const DEFAULT_SCENARIO: ReportsScenario = {
  isAdmin: true,
  plan: 'active',
  hasSafeAccounts: true,
  monthEndCount: SAMPLE_MONTH_END_COUNT,
  currencyHistory: SAMPLE_CURRENCY_HISTORY,
  load: 'ready',
  hasUnreadSafeAccount: false,
  exportOutcome: 'ready',
  breakdownView: 'safeAccount',
  openSafeLineIds: [],
}
