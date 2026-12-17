import { useMemo } from 'react'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useTWAPFallbackHandlerAddress } from '@/features/swap/public/hooks/useIsTWAPFallbackHandler'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { identifyOfficialFallbackHandler } from '@safe-global/utils/services/contracts/deployments'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'

/**
 * Hook to get the official deployment name of the current Safe's fallback handler,
 * verified against the handler address on the current chain.
 * @returns The contract name of the matching official deployment, or undefined if the
 * address matches no known deployment (so unknown handlers are not mislabelled)
 */
export const useFallbackHandlerName = (): string | undefined => {
  const { safe } = useSafeInfo()
  const twapFallbackHandler = useTWAPFallbackHandlerAddress()
  const address = safe.fallbackHandler?.value
  const chainId = safe.chainId
  const isRecipientAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true

  return useMemo(() => {
    if (!address) {
      return undefined
    }

    const officialHandler = identifyOfficialFallbackHandler(address, chainId, isRecipientAllowlistEnabled)
    if (officialHandler === 'compatibility') {
      return 'CompatibilityFallbackHandler'
    }

    if (officialHandler === 'token-callback') {
      return 'TokenCallbackHandler'
    }

    // CoW's TWAP handler is CoW's own instance of the ExtensibleFallbackHandler
    if (officialHandler === 'extensible' || sameAddress(address, twapFallbackHandler)) {
      return 'ExtensibleFallbackHandler'
    }

    return undefined
  }, [address, chainId, twapFallbackHandler, isRecipientAllowlistEnabled])
}
