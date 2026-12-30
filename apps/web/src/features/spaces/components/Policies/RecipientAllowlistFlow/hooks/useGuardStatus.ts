import { usePolicyGuard } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import type { PolicyGuardState, PolicyGuardTarget } from '@/features/policy-guard/public/types'
import type { GuardStatus } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/GuardStatusBanner'

type GuardStatusResult = {
  guard?: GuardStatus
  /** The state read from the chain; `undefined` until the read is done. */
  guardState?: PolicyGuardState
  retry: () => void
}

/** The policy guard read of the picked Safe as one banner state; none until a Safe is picked. */
export const useGuardStatus = (target?: PolicyGuardTarget): GuardStatusResult => {
  const { state, isLoading, isRetrying, error, refetch } = usePolicyGuard(target)

  if (!target) {
    return { retry: refetch }
  }
  if (state) {
    return { guard: state, guardState: state, retry: refetch }
  }
  if (error) {
    return { guard: { status: isRetrying ? 'loading' : 'error' }, retry: refetch }
  }
  if (isLoading) {
    return { guard: { status: 'loading' }, retry: refetch }
  }
  // A settled read with nothing to show means CGW has no such Safe: it is counterfactual
  return { guard: { status: 'not-activated' }, retry: refetch }
}
