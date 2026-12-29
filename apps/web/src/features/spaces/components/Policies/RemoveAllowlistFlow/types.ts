import type { AllowlistRule } from '@/features/policy-guard/public/types'
import type { WithConfigurationRequests } from '../hooks/useContinueWithRequests'

export type RemoveAllowlistFlowData = WithConfigurationRequests & {
  chainId: string
  safeAddress: string
  guardAddress: string
  /** The rules the Safe enforces, which the removal deletes. */
  rules: AllowlistRule[]
}
