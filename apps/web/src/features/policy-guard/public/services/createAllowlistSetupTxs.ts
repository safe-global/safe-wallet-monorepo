import {
  ALLOWLIST_UNAVAILABLE_ERROR,
  GUARD_NOT_SUPPORTED_ERROR,
  TRANSACTION_TOO_LARGE_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { AllowlistSetup, PolicyConfiguration, PolicyGuardState } from '../types'
import { AllowlistError, AllowlistTooLargeError } from './AllowlistError'
import { estimateConfigurationGas, getConfigurationLimitError, MAX_TRANSACTION_GAS } from './allowlistLimits'
import { withFirstSetupDefaults } from '../../services/firstSetupDefaults'
import { getTokenCallbackHandlerAddress, isTokenCallbackHandler } from './fallbackHandlers'
import { createFirstSetupTxs, createRequestConfigurationTxs, getConfigurationRoot } from './policyGuardEncoders'

type RequestedConfigurations = {
  chainId: string
  safeAddress: string
  guardState: PolicyGuardState
  configurations: PolicyConfiguration[]
}

/** What the guard gets, with the defaults of a first setup. Throws when it doesn't fit into one transaction. */
export const getInstalledConfigurations = ({
  chainId,
  safeAddress,
  guardState,
  configurations,
}: RequestedConfigurations): PolicyConfiguration[] => {
  // A guard in one slot has to be removed first, which the setup's first step offers
  if (guardState.status !== 'none' && guardState.status !== 'known') {
    throw new AllowlistError(GUARD_NOT_SUPPORTED_ERROR)
  }

  const installed =
    guardState.status === 'none' ? withFirstSetupDefaults(chainId, safeAddress, configurations) : configurations
  const limitError = getConfigurationLimitError(installed)
  if (limitError) {
    throw new AllowlistTooLargeError(limitError)
  }
  if (estimateConfigurationGas(installed) > MAX_TRANSACTION_GAS) {
    throw new AllowlistTooLargeError(TRANSACTION_TOO_LARGE_ERROR)
  }
  return installed
}

export const createAllowlistSetupTxs = ({
  guardAddress,
  currentFallbackHandler,
  heldRoots = [],
  ...requested
}: RequestedConfigurations & {
  guardAddress: string
  currentFallbackHandler?: string
  /** The roots of the requests that the guard holds for the Safe. */
  heldRoots?: string[]
}): AllowlistSetup => {
  const { chainId, safeAddress, guardState } = requested
  const installed = getInstalledConfigurations(requested)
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
