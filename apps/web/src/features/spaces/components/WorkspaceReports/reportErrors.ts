import type { ReportsError } from '@safe-global/views/features/spaces/components/Reports/types'

const NO_ACTIVE_SUBSCRIPTION = 'NO_ACTIVE_SUBSCRIPTION'
const HTTP_TOO_MANY_REQUESTS = 429

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** The Workspace has no active subscription; a 403 for a non-member carries no `code`. */
export const isNoSubscriptionError = (error: unknown): boolean =>
  isRecord(error) && isRecord(error.data) && error.data.code === NO_ACTIVE_SUBSCRIPTION

/** `rateLimited` for a 429 of the per-Workspace limit, `failed` for any other error. */
export const toReportsError = (error: unknown): ReportsError =>
  isRecord(error) && error.status === HTTP_TOO_MANY_REQUESTS ? 'rateLimited' : 'failed'
