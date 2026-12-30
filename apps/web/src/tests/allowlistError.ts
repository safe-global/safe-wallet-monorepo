import type { AllowlistError } from '@/features/policy-guard/public/services/AllowlistError'

/** Jest treats an `Error` and an `AllowlistError` with one message as equal, so this also matches the name. */
export const allowlistError = (message: string): AllowlistError =>
  expect.objectContaining({ name: 'AllowlistError', message })
