import { useCallback } from 'react'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { useNativeTokenInfo } from '@/hooks/useNativeTokenInfo'
import { useTrustedTokenBalances } from '@/hooks/loadables/useTrustedTokenBalances'
import type { TokenSymbolLookup } from '../utils/recipientAllowlistResults'
import type { GuardedTransfer } from '../utils/toGuardedTransaction'

/** Looks up the symbol of a transferred token among the Safe's balances; loads them only when a token is transferred. */
export const useTransferTokenSymbol = (transfers: GuardedTransfer[]): TokenSymbolLookup => {
  const { symbol: nativeSymbol } = useNativeTokenInfo()
  const [balances] = useTrustedTokenBalances({ skip: transfers.every(({ method }) => method === 'native') })

  return useCallback(
    ({ method, call }) =>
      method === 'native'
        ? nativeSymbol
        : balances?.items.find(({ tokenInfo }) => sameAddress(tokenInfo.address, call.to))?.tokenInfo.symbol,
    [balances, nativeSymbol],
  )
}
