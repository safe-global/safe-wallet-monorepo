import type { CancelAllowlistRequest } from '../utils/cancelAllowlistRequest'

export type CancelAllowlistFlowData = CancelAllowlistRequest & {
  chainId: string
  safeAddress: string
  guardAddress: string
}
