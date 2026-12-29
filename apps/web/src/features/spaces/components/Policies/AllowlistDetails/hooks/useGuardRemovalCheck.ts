import { usePolicyGuard } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import type { ForeignGuard } from '@/features/policy-guard/public/types'
import type { ActiveAllowlistPolicy, GuardRemovalCheck } from '../../AllowlistDrawer/resolveState'

const toOtherGuardCheck = (otherGuards: ForeignGuard[]): GuardRemovalCheck => {
  // With another guard in both slots, the policy guard is in neither
  if (otherGuards.length > 1) {
    return 'other-guards'
  }
  return otherGuards.some(({ slot }) => slot === 'module') ? 'other-module-guard' : 'other-transaction-guard'
}

/** Reads the guard slots of a Safe whose guard waits to come off; nothing is read for any other allowlist. */
export const useGuardRemovalCheck = ({
  safe,
  awaitingGuardRemoval,
}: Pick<ActiveAllowlistPolicy, 'safe' | 'awaitingGuardRemoval'>): GuardRemovalCheck | undefined => {
  const target = awaitingGuardRemoval ? { chainId: safe.chainId, safeAddress: safe.address } : undefined
  const { state, isLoading, isRetrying } = usePolicyGuard(target)

  if (!target) {
    return undefined
  }
  if (!state || state.status === 'unsupported') {
    return isLoading || isRetrying ? 'loading' : 'failed'
  }
  return state.status === 'unknown' ? toOtherGuardCheck(state.foreignGuards) : 'ok'
}
