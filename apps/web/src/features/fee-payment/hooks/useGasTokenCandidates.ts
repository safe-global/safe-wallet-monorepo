import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'

import { useTrustedTokenBalances } from '@/hooks/loadables/useTrustedTokenBalances'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useGetGasTokensQuery } from '@/store/api/gateway'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { Balances } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import type { FeePreviewTx } from '../public/hooks/useResolvedGasToken'
import { isPayFromSafeAvailable } from '../public/utils/isPayFromSafeAvailable'

type Balance = Balances['items'][number]

export type GasTokenCandidate = {
  address: string
  symbol: string
  logoUri: string
  decimals: number
  fiatBalance: string
}

export type GasTokenCandidatesResult = {
  candidates: GasTokenCandidate[]
  defaultAddress?: string
  hasGasTokenList: boolean
}

const parseFiatBalance = (fiatBalance: string): number => {
  const value = Number(fiatBalance)
  return Number.isFinite(value) ? value : 0
}

// Some chains return the native token with a non-zero address (POL on Polygon).
const isNativeBalance = ({ tokenInfo }: Balance): boolean =>
  tokenInfo.type === 'NATIVE_TOKEN' || sameAddress(tokenInfo.address, ZERO_ADDRESS)

const nativeFirstThenByFiat = (a: Balance, z: Balance): number => {
  const aNative = isNativeBalance(a)
  if (aNative !== isNativeBalance(z)) {
    return aNative ? -1 : 1
  }
  return parseFiatBalance(z.fiatBalance) - parseFiatBalance(a.fiatBalance)
}

// The native token is not in the gas tokens list: the fee service accepts it on every chain.
export const useGasTokenCandidates = (tx: FeePreviewTx | undefined): GasTokenCandidatesResult => {
  const [balances] = useTrustedTokenBalances()
  const { safe } = useSafeInfo()
  const chain = useCurrentChain()

  const { data: gasTokens } = useGetGasTokensQuery(
    isPayFromSafeAvailable(chain) ? { chainId: chain.chainId } : skipToken,
  )

  const candidates = useMemo<GasTokenCandidate[]>(() => {
    if (!tx || !balances?.items || !chain?.chainId || safe.threshold <= 0) {
      return []
    }

    const canPayGas = (balance: Balance) =>
      isNativeBalance(balance) ||
      (gasTokens ?? []).some((gasToken) => sameAddress(gasToken.address, balance.tokenInfo.address))

    // The TX Service native logo can fail to load in the IframeIcon sandbox.
    const logoOf = (balance: Balance) =>
      isNativeBalance(balance) ? (chain.nativeCurrency.logoUri ?? balance.tokenInfo.logoUri) : balance.tokenInfo.logoUri

    return balances.items
      .filter((balance) => BigInt(balance.balance) > 0n && canPayGas(balance))
      .sort(nativeFirstThenByFiat)
      .map((balance) => ({
        address: balance.tokenInfo.address,
        symbol: balance.tokenInfo.symbol,
        logoUri: logoOf(balance),
        decimals: balance.tokenInfo.decimals,
        fiatBalance: balance.fiatBalance,
      }))
  }, [tx, balances, chain?.chainId, chain?.nativeCurrency.logoUri, safe.threshold, gasTokens])

  return { candidates, defaultAddress: candidates[0]?.address, hasGasTokenList: gasTokens !== undefined }
}
