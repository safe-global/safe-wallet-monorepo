import { skipToken } from '@reduxjs/toolkit/query'
import type { SafeTransaction } from '@safe-global/types-kit'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'

import { useGetPayFromSafeFeePreviewQuery } from '@/store/api/gateway'
import { toSupportedFiatCode } from '@/store/api/gateway/payFromSafeFeePreview'
import { isPayFromSafeAvailable } from '../utils/isPayFromSafeAvailable'
import useCurrency from '@/hooks/useCurrency'

type Args = {
  enabled: boolean
  safeTx: SafeTransaction | undefined
  chain: Chain | undefined
  safeAddress: string | undefined
  gasToken: string | undefined
  numberSignatures: number
}

const isEligible = ({ enabled, chain, numberSignatures }: Args): boolean =>
  enabled && isPayFromSafeAvailable(chain) && numberSignatures > 0

/**
 * Thin wrapper around `useGetPayFromSafeFeePreviewQuery` that centralises the arg shape and the
 * eligibility gate. RTK Query dedupes identical args across consumers, so calling this from
 * multiple components (FeesPreview hook, Receipt, etc.) issues a single network request.
 *
 * Skipped entirely on chains without a RELAY_FEE relayer — the CGW rejects every preview
 * there, so no `enabled` flag from a caller can override the capability gate.
 */
export const usePayFromSafeFeePreview = (args: Args) => {
  const { safeTx, chain, safeAddress, gasToken, numberSignatures } = args
  const currency = useCurrency()

  return useGetPayFromSafeFeePreviewQuery(
    isEligible(args) && currency && chain && safeTx && safeAddress && gasToken
      ? {
          chainId: chain.chainId,
          safeAddress,
          tx: {
            to: safeTx.data.to,
            value: safeTx.data.value,
            data: safeTx.data.data,
            operation: safeTx.data.operation,
            gasToken,
            numberSignatures,
            nonce: safeTx.data.nonce,
            fiatCode: toSupportedFiatCode(currency),
          },
        }
      : skipToken,
  )
}
