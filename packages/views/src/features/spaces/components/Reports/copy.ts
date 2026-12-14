import type {
  BreakdownView,
  ReportsError,
  UnreadSafeAccounts,
} from '@safe-global/views/features/spaces/components/Reports/types'

export const PAST_MONTH_ENDS_NOTE = 'Past month ends keep the currency they were captured in.'

export const lockedCurrencyHint = (currency: string): string =>
  `Locked. This month end was captured in ${currency} and does not change.`

export const EMPTY_BREAKDOWN: Record<BreakdownView, string> = {
  safeAccount: 'No Safe accounts in this report.',
  asset: 'No assets in this report.',
}

export const NOW_LABEL = 'Now'

export const NO_CHANGE = 'No change'

/** "End of November 2026" from "November 2026". */
export const monthEndLabel = (monthAndYear: string): string => `End of ${monthAndYear}`

export const networkCountLabel = (count: number): string => `${count} networks`

export const TOKEN_KIND = 'Token'

export const positionKind = (protocol: string): string => `${protocol} position`

/** "End of November 2026. Prices at 00:00 UTC on 1 December 2026." */
export const statementAsOf = (period: string, time: string, date: string): string =>
  `${period}. Prices at ${time} UTC on ${date}.`

export const LOAD_ERRORS: Record<ReportsError, string> = {
  failed: 'Reports could not be loaded.',
  rateLimited: 'You reached the reports limit. Try again shortly.',
}

export const EXPORT_ERRORS: Record<ReportsError, string> = {
  failed: 'Export failed. Nothing was downloaded. Try again.',
  rateLimited: 'You reached the export limit. Try again in a minute.',
}

export const BREAKDOWN_ERROR = 'The breakdown could not be loaded. Close the month and open it again to retry.'

export const REFRESH_ERRORS: Record<ReportsError, string> = {
  failed: 'The reports could not be refreshed. They show the last figures that loaded.',
  rateLimited: 'Too many requests. The reports show the last figures that loaded. Try again in a minute.',
}

export const unreadNoticeTitle = (unread: UnreadSafeAccounts): string => {
  if (unread === 'unknown') {
    return 'Some Safe accounts could not be read. Their balances are missing from the total.'
  }
  const missing = unread.count === 1 ? 'Its balance is' : 'Their balances are'
  return `${unread.count} of ${unread.total} Safe accounts could not be read. ${missing} missing from the total.`
}
