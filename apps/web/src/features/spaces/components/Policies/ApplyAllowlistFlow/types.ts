import type {
  AllowlistScheduledChange,
  GuardSlotName,
} from '@safe-global/views/features/spaces/components/Policies/types'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'

export type ApplyAllowlistFlowData = {
  chainId: string
  safeAddress: string
  guardAddress: string
  /** The change the request applies. */
  operation: AllowlistScheduledChange['operation']
  /** The pre-image of the requested root, as stored in CGW. */
  configurations: PolicyConfiguration[]
  /** The nonce of the queued cancel, which the apply takes so that only one of the two can execute. */
  nonce?: number
  /** The slot the Safe's guard is missing from, which decides what stays blocked after a removal. */
  missingGuardSlot?: GuardSlotName
}
