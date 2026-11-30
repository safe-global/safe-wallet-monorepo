import { sameAddress } from '@safe-global/utils/utils/addresses'
import {
  EMPTY_ALLOWLIST_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  GUARD_UNAVAILABLE_ERROR,
  REMOVAL_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistSetup, PolicyGuardState } from '@/features/policy-guard/public/types'
import {
  buildAllowlistChangeConfigurations,
  buildAllowlistConfigurations,
  clearGuardExitConfigurations,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { isAllowlistRemovable } from '@/features/policy-guard/public/services/allowlistLimits'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import type { AllowlistRule } from '../types'

export type AllowlistSetupInput = {
  chainId: string
  safeAddress: string
  guardState: PolicyGuardState
  /** The rules the user chose in the form. */
  rules: AllowlistRule[]
  /** Only for an edit: the rules in force, as the form shows them, and the guard that holds them. */
  edit?: { rulesInForce: AllowlistRule[]; guardAddress?: string }
  currentFallbackHandler?: string
  /** The roots of the requests that the guard holds for the Safe. */
  heldRoots: string[]
}

/**
 * The calls of the setup transaction of a first setup, or of the request transaction of an edit. Throws the error to
 * show when the allowlist cannot be set up.
 */
export const buildAllowlistSetup = ({
  chainId,
  safeAddress,
  guardState,
  rules,
  edit,
  currentFallbackHandler,
  heldRoots,
}: AllowlistSetupInput): AllowlistSetup => {
  // An edit only requests a change on the guard that holds the rules in force.
  if (
    edit &&
    (guardState.status !== 'known' || !edit.guardAddress || !sameAddress(guardState.guardAddress, edit.guardAddress))
  ) {
    throw new Error(GUARD_NOT_SUPPORTED_ERROR)
  }

  const isGuardInstalled = guardState.status === 'known' || guardState.status === 'partial'
  const guardAddress = isGuardInstalled ? guardState.guardAddress : getPolicyGuardAddress(chainId)
  if (!guardAddress) {
    throw new Error(guardState.status === 'none' ? GUARD_UNAVAILABLE_ERROR : GUARD_NOT_SUPPORTED_ERROR)
  }

  const configurations = edit
    ? buildAllowlistChangeConfigurations(chainId, edit.rulesInForce, rules)
    : [...clearGuardExitConfigurations(safeAddress), ...buildAllowlistConfigurations(chainId, rules)]
  if (configurations.length === 0) throw new Error(EMPTY_ALLOWLIST_ERROR)

  const setup = createAllowlistSetupTxs({
    chainId,
    safeAddress,
    guardAddress,
    guardState,
    configurations,
    currentFallbackHandler,
  })
  if (!isAllowlistRemovable(rules)) throw new Error(REMOVAL_TOO_LARGE_ERROR)

  // The guard rejects a request it still holds, such as an identical edit that expired, so the request transaction
  // first withdraws it.
  if (!heldRoots.includes(setup.root)) return setup
  return { ...setup, txs: [createInvalidateRootTx(guardAddress, setup.root), ...setup.txs] }
}
