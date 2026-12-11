import type {
  BreakdownView,
  ReportsError,
  UnreadSafeAccounts,
} from '@safe-global/views/features/spaces/components/Reports/types'

export const PAST_MONTH_ENDS_NOTE = 'Past month ends keep the currency they were captured in.'

export const lockedCurrencyHint = (currency: string): string =>
  `Locked. This month end was captured in ${currency} and does not change.`

export const BREAKDOWN_VIEWS: Record<BreakdownView, string> = {
  safeAccount: 'By Safe account',
  asset: 'By asset',
}

export const EMPTY_BREAKDOWN: Record<BreakdownView, string> = {
  safeAccount: 'No Safe accounts in this report.',
  asset: 'No assets in this report.',
}

export const EXPORT_ERRORS: Record<ReportsError, string> = {
  failed: 'Export failed. Nothing was downloaded. Try again.',
  rateLimited: 'You reached the export limit. Try again in a minute.',
}

export const unreadNoticeTitle = (unread: UnreadSafeAccounts): string => {
  if (unread === 'unknown') {
    return 'Some Safe accounts could not be read. Their balances are missing from the total.'
  }
  const missing = unread.count === 1 ? 'Its balance is' : 'Their balances are'
  return `${unread.count} of ${unread.total} Safe accounts could not be read. ${missing} missing from the total.`
}
