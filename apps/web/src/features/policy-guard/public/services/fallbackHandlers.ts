import {
  getCompatibilityFallbackHandlerDeployment,
  getTokenCallbackHandlerDeployment,
} from '@safe-global/safe-deployments'
import { identifyOfficialFallbackHandler } from '@safe-global/utils/services/contracts/deployments'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'

// It confirms no signature, so with it no off-chain signature of the Safe passes
export const getTokenCallbackHandlerAddress = (chainId: string): string | undefined =>
  getTokenCallbackHandlerDeployment({ version: '1.5.0', network: chainId })?.networkAddresses[chainId]

export const isTokenCallbackHandler = (chainId: string, address?: string | null): boolean =>
  !!address && identifyOfficialFallbackHandler(address, chainId, true) === 'token-callback'

/** The CompatibilityFallbackHandler a Safe of `safeVersion` gets when it is created, e.g. for `1.5.0+L2`. */
export const getDefaultFallbackHandlerAddress = (chainId: string, safeVersion: string): string | undefined => {
  const [version] = safeVersion.split('+')
  return getCompatibilityFallbackHandlerDeployment({ version, network: chainId })?.networkAddresses[chainId]
}

/** A fallback handler whose features are lost when the CompatibilityFallbackHandler is set, e.g. CoW's TWAP handler. */
export const isCustomFallbackHandler = (chainId: string, address?: string | null): boolean => {
  if (!address || sameAddress(address, ZERO_ADDRESS)) {
    return false
  }
  const officialType = identifyOfficialFallbackHandler(address, chainId, true)
  return officialType !== 'compatibility' && officialType !== 'token-callback'
}
