import {
  ALLOWLIST_UNAVAILABLE_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  TRANSACTION_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistSetup, PolicyConfiguration, PolicyGuardState } from '../types'
import { AllowlistError } from './AllowlistError'
import { estimateConfigurationGas, getConfigurationLimitError, MAX_TRANSACTION_GAS } from './allowlistLimits'
import { withFirstSetupDefaults } from '../../services/firstSetupDefaults'
import { getTokenCallbackHandlerAddress, isTokenCallbackHandler } from './fallbackHandlers'
import { createFirstSetupTxs, createRequestConfigurationTxs, getConfigurationRoot } from './policyGuardEncoders'

export const createAllowlistSetupTxs = ({
  chainId,
  safeAddress,
  guardAddress,
  guardState,
  configurations,
  currentFallbackHandler,
  heldRoots = [],
}: {
  chainId: string
  safeAddress: string
  guardAddress: string
  guardState: PolicyGuardState
  configurations: PolicyConfiguration[]
  currentFallbackHandler?: string
  /** The roots of the requests that the guard holds for the Safe. */
  heldRoots?: string[]
}): AllowlistSetup => {
  // A guard in one slot has to be removed first, which the setup's first step offers
  if (guardState.status !== 'none' && guardState.status !== 'known') {
    throw new AllowlistError(GUARD_NOT_SUPPORTED_ERROR)
  }

  const installed =
    guardState.status === 'none' ? withFirstSetupDefaults(chainId, safeAddress, configurations) : configurations
  const limitError = getConfigurationLimitError(installed)
  if (limitError) {
    throw new AllowlistError(limitError)
  }
  if (estimateConfigurationGas(installed) > MAX_TRANSACTION_GAS) {
    throw new AllowlistError(TRANSACTION_TOO_LARGE_ERROR)
  }
  const setup = { configurations: installed, root: getConfigurationRoot(installed) }

  if (guardState.status === 'none') {
    const tokenCallbackHandler = getTokenCallbackHandlerAddress(chainId)
    if (!tokenCallbackHandler) {
      throw new AllowlistError(ALLOWLIST_UNAVAILABLE_ERROR)
    }
    const fallbackHandler = isTokenCallbackHandler(chainId, currentFallbackHandler) ? undefined : tokenCallbackHandler
    return {
      ...setup,
      txs: createFirstSetupTxs({ safeAddress, guardAddress, configurations: installed, fallbackHandler }),
      requests: [],
    }
  }

  return { ...setup, txs: createRequestConfigurationTxs(guardAddress, [setup.root], heldRoots), requests: [setup] }
}
