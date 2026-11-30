import type { AllowlistRule } from '@/features/policy-guard/public/types'

export type RemoveAllowlistFlowData = {
  chainId: string
  safeAddress: string
  guardAddress: string
  /** The rules the Safe enforces, which the removal deletes. */
  rules: AllowlistRule[]
}
