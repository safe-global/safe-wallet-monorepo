import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { GuardSlot, PolicyGuardState } from '../types'

/**
 * The slot the policy guard is missing from, given the policy guard each slot holds.
 * A different policy guard in the module slot leaves the transaction slot's guard out of it, as an empty slot does.
 */
export const getMissingGuardSlot = ({
  transaction,
  module,
}: Partial<Record<GuardSlot, string>>): GuardSlot | undefined => {
  if (!transaction) {
    return module ? 'transaction' : undefined
  }
  return module && sameAddress(transaction, module) ? undefined : 'module'
}

/** Whether the policy guard checks the module transactions of the Safe, as an active allowlist needs it to. */
export const isPolicyGuardOnModules = (state?: PolicyGuardState): boolean =>
  state?.status === 'known' || (state?.status === 'partial' && state.missingSlot === 'transaction')
