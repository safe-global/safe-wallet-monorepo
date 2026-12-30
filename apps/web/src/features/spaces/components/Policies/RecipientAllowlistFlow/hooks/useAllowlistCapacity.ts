import { useMemo } from 'react'
import type { AllowlistEntry } from '@safe-global/views/features/spaces/components/Policies/types'
import type { PolicyGuardState, PolicyGuardTarget } from '@/features/policy-guard/public/types'
import type { RecipientAllowlistFormValues } from '../types'
import { getAllowlistCapacity, UNLIMITED_CAPACITY, type AllowlistCapacity } from '../utils/allowlistCapacity'
import { toAllowlistRules } from '../utils/allowlistEdit'

type AllowlistCapacityInput = {
  target?: PolicyGuardTarget
  guardState?: PolicyGuardState
  /** Only for an edit: the live allowlist and the guard that holds it. */
  baseline?: AllowlistEntry[]
  baselineGuard?: string
}

/** What still fits into the allowlist of the form. No limit is known until the guard of the picked Safe is read. */
export const useAllowlistCapacity = (
  { entries }: RecipientAllowlistFormValues,
  { target, guardState, baseline, baselineGuard }: AllowlistCapacityInput,
): AllowlistCapacity => {
  const chainId = target?.chainId
  const safeAddress = target?.safeAddress

  return useMemo(() => {
    if (!chainId || !safeAddress || !guardState) {
      return UNLIMITED_CAPACITY
    }
    const edit = baseline && { rulesInForce: toAllowlistRules(baseline), guardAddress: baselineGuard }
    return getAllowlistCapacity(entries, { chainId, safeAddress, guardState, edit })
  }, [entries, chainId, safeAddress, guardState, baseline, baselineGuard])
}
