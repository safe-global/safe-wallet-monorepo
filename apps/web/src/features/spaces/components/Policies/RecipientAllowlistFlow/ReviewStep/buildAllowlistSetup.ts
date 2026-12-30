import { sameAddress } from '@safe-global/utils/utils/addresses'
import {
  EMPTY_ALLOWLIST_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  GUARD_UNAVAILABLE_ERROR,
  RECIPIENT_IS_SAFE_ERROR,
  CHANGE_TOO_LARGE_ERROR,
  REMOVAL_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type {
  AllowlistRule,
  AllowlistSetup,
  PolicyConfiguration,
  PolicyGuardState,
} from '@/features/policy-guard/public/types'
import {
  AllowlistError,
  AllowlistInputError,
  AllowlistTooLargeError,
} from '@/features/policy-guard/public/services/AllowlistError'
import {
  buildAllowlistChangeConfigurations,
  buildAllowlistConfigurations,
  clearGuardExitConfigurations,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { isAllowlistRemovable } from '@/features/policy-guard/public/services/allowlistLimits'
import { getAllowlistPairKeys } from '@/features/policy-guard/public/services/allowlistPairs'
import {
  createAllowlistSetupTxs,
  getInstalledConfigurations,
} from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'

export type AllowlistChangeInput = {
  chainId: string
  safeAddress: string
  guardState: PolicyGuardState
  rules: AllowlistRule[]
  /** Only for an edit: the rules in force, each token with its own recipients, and the guard that holds them. */
  edit?: { rulesInForce: AllowlistRule[]; guardAddress?: string }
}

export type AllowlistSetupInput = AllowlistChangeInput & {
  currentFallbackHandler?: string
  heldRoots: string[]
}

const buildCheckedConfigurations = ({
  chainId,
  safeAddress,
  guardState,
  rules,
  edit,
}: AllowlistChangeInput): { guardAddress: string; configurations: PolicyConfiguration[] } => {
  // A rule to the Safe itself would replace the rule that lets the signers reject a transaction
  if (rules.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, safeAddress)))) {
    throw new AllowlistInputError(RECIPIENT_IS_SAFE_ERROR)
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

  // An allowlist that is already too large to remove gets smaller step by step
  const pairsInForce = getAllowlistPairKeys(edit?.rulesInForce ?? [])
  const addsRecipients = [...getAllowlistPairKeys(rules)].some((pair) => !pairsInForce.has(pair))
  if (addsRecipients && !isAllowlistRemovable(rules)) {
    throw new AllowlistTooLargeError(REMOVAL_TOO_LARGE_ERROR)
  }

  const configurations = edit
    ? buildAllowlistChangeConfigurations(chainId, edit.rulesInForce, rules)
    : [...clearGuardExitConfigurations(safeAddress), ...buildAllowlistConfigurations(chainId, rules)]
  if (configurations.length === 0) {
    throw new AllowlistInputError(EMPTY_ALLOWLIST_ERROR)
  }

  getInstalledConfigurations({ chainId, safeAddress, guardState, configurations })
  return { guardAddress, configurations }
}

/** Why the allowlist is too large to be set up. The review reports every other error. */
export const getAllowlistSizeError = (input: AllowlistChangeInput): string | undefined => {
  try {
    buildCheckedConfigurations(input)
  } catch (error) {
    if (!(error instanceof AllowlistTooLargeError)) {
      return undefined
    }
    // An edit can also take out too much at once, and taking out more would not help
    return input.edit && error.message !== REMOVAL_TOO_LARGE_ERROR ? CHANGE_TOO_LARGE_ERROR : error.message
  }
}

/** Throws the error to show when the allowlist cannot be set up. */
export const buildAllowlistSetup = ({
  currentFallbackHandler,
  heldRoots,
  ...change
}: AllowlistSetupInput): AllowlistSetup => {
  const { chainId, safeAddress, guardState } = change
  const { guardAddress, configurations } = buildCheckedConfigurations(change)
  return createAllowlistSetupTxs({
    chainId,
    safeAddress,
    guardAddress,
    guardState,
    configurations,
    currentFallbackHandler,
    heldRoots,
  })
}
