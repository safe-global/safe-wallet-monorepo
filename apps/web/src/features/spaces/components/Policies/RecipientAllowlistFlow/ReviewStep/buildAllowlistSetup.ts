import { sameAddress } from '@safe-global/utils/utils/addresses'
import {
  EMPTY_ALLOWLIST_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  GUARD_UNAVAILABLE_ERROR,
  RECIPIENT_IS_SAFE_ERROR,
  REMOVAL_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistRule, AllowlistSetup, PolicyGuardState } from '@/features/policy-guard/public/types'
import { AllowlistError } from '@/features/policy-guard/public/services/AllowlistError'
import {
  buildAllowlistChangeConfigurations,
  buildAllowlistConfigurations,
  clearGuardExitConfigurations,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { isAllowlistRemovable } from '@/features/policy-guard/public/services/allowlistLimits'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'

export type AllowlistSetupInput = {
  chainId: string
  safeAddress: string
  guardState: PolicyGuardState
  rules: AllowlistRule[]
  /** Only for an edit: the rules in force, each token with its own recipients, and the guard that holds them. */
  edit?: { rulesInForce: AllowlistRule[]; guardAddress?: string }
  currentFallbackHandler?: string
  heldRoots: string[]
}

/** Throws the error to show when the allowlist cannot be set up. */
export const buildAllowlistSetup = ({
  chainId,
  safeAddress,
  guardState,
  rules,
  edit,
  currentFallbackHandler,
  heldRoots,
}: AllowlistSetupInput): AllowlistSetup => {
  // A rule to the Safe itself would replace the rule that lets the signers reject a transaction
  if (rules.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, safeAddress)))) {
    throw new AllowlistError(RECIPIENT_IS_SAFE_ERROR)
  }

  if (
    edit &&
    (guardState.status !== 'known' || !edit.guardAddress || !sameAddress(guardState.guardAddress, edit.guardAddress))
  ) {
    throw new AllowlistError(GUARD_NOT_SUPPORTED_ERROR)
  }

  const isGuardInstalled = guardState.status === 'known' || guardState.status === 'partial'
  const guardAddress = isGuardInstalled ? guardState.guardAddress : getPolicyGuardAddress(chainId)
  if (!guardAddress) {
    throw new AllowlistError(guardState.status === 'none' ? GUARD_UNAVAILABLE_ERROR : GUARD_NOT_SUPPORTED_ERROR)
  }

  const configurations = edit
    ? buildAllowlistChangeConfigurations(chainId, edit.rulesInForce, rules)
    : [...clearGuardExitConfigurations(safeAddress), ...buildAllowlistConfigurations(chainId, rules)]
  if (configurations.length === 0) {
    throw new AllowlistError(EMPTY_ALLOWLIST_ERROR)
  }

  const setup = createAllowlistSetupTxs({
    chainId,
    safeAddress,
    guardAddress,
    guardState,
    configurations,
    currentFallbackHandler,
    heldRoots,
  })
  if (!isAllowlistRemovable(rules)) {
    throw new AllowlistError(REMOVAL_TOO_LARGE_ERROR)
  }
  return setup
}
