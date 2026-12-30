import { useMemo } from 'react'
import { useBalancesGetBalancesV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import { useTokensGetTokensV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/tokens'
import { getNativeTokenDisplay } from '@safe-global/utils/utils/chains'
import useChainId from '@/hooks/useChainId'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useChain } from '@/hooks/useChains'
import { useTokenListSetting } from '@/hooks/loadables/useLoadBalances'
import { getPopularTokenAddresses } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/popularTokens'
import { buildTokenOptions, toPopularToken, type NativeCurrencyInfo, type TokenOption } from '@/utils/tokenOptions'
import { useCustomTokens } from '@/components/common/CustomTokensProvider'
import useCurrency from '@/hooks/useCurrency'

export type TokenOptionsResult = {
  /** Held tokens first (fiat desc), then existing-limit and custom tokens, then popular in table order (native first). */
  options: TokenOption[]
  /** False while the query is skipped. */
  isLoading: boolean
  isError: boolean
  refetch: () => void
  /** False for chains without a popular list. */
  isPopularLoading: boolean
  isPopularError: boolean
  /** No-op for chains without a popular list. */
  refetchPopular: () => void
  /** `${chainId}:${safeAddress}`; `''` when no Safe is selected. Changes exactly when the Safe changes. */
  identityKey: string
}

export const buildIdentityKey = (chainId: string, safeAddress: string): string =>
  safeAddress ? `${chainId}:${safeAddress}` : ''

const noop = (): void => {}

/**
 * @param extraTokens - Tokens to keep selectable whichever lists the queries return, such as an
 *   existing limit's token in the edit flow. Pass nothing elsewhere.
 * @param skip - Leaves both lists unrequested, for a caller that may need no token.
 *
 * @remarks
 * Held tokens come from the Transaction Service balances endpoint, not the portfolio one: only it
 * returns zero balances.
 */
const useSpendingLimitTokenOptions = (
  extraTokens: readonly TokenOption[] = [],
  { skip: isSkipped }: { skip?: boolean } = {},
): TokenOptionsResult => {
  const chainId = useChainId()
  const { safe, safeAddress } = useSafeInfo()
  const chain = useChain(chainId)
  const currency = useCurrency()
  const trusted = useTokenListSetting()

  // `useChainId` can flip a render before `useSafeInfo` catches up — see useLoadSafeInfo's `isStoredSafeValid`.
  const identityMatchesChain = safe.chainId === chainId
  // The Transaction Service has no balances for an undeployed Safe.
  const hasValidSafe = Boolean(safeAddress) && safe.deployed && identityMatchesChain
  const skip = isSkipped || !hasValidSafe || trusted === undefined || !currency

  const { currentData, isLoading, isFetching, isError, refetch } = useBalancesGetBalancesV1Query(
    { chainId, safeAddress, fiatCode: currency ?? '', trusted },
    { skip },
  )

  const popularAddresses = getPopularTokenAddresses(chainId)
  const hasPopular = popularAddresses.length > 0
  const {
    currentData: popularData,
    isLoading: popularIsLoading,
    isFetching: popularIsFetching,
    isError: popularIsError,
    refetch: refetchPopular,
  } = useTokensGetTokensV1Query({ chainId, addresses: popularAddresses.join(',') }, { skip: isSkipped || !hasPopular })

  // Default to showing it while the chain config loads, as useCounterfactualBalances does.
  const showNative = chain ? getNativeTokenDisplay(chain).showNativeInBalances : true

  const native = useMemo<NativeCurrencyInfo | undefined>(() => {
    if (!chain || !showNative) {
      return undefined
    }
    const { symbol, name, decimals, logoUri } = chain.nativeCurrency
    return { symbol, name, decimals, logoUri }
  }, [chain, showNative])

  const popular = useMemo(
    () => (popularData ?? []).filter((token) => token.type !== 'ERC721').map(toPopularToken),
    [popularData],
  )

  const customTokens = useCustomTokens(chainId)
  const extra = [...extraTokens, ...customTokens]
  // A new array every render at the call sites, so key on the addresses rather than the reference.
  const extraKey = extra.map((token) => token.address).join(',')
  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  // biome-ignore lint/plugin/unnecessaryDependencies: suppressed before the move to Biome
  const options = useMemo(
    () => buildTokenOptions({ balances: currentData?.items, popular, native, showNative, extra }),
    [currentData, popular, native, showNative, extraKey],
  )

  return {
    options,
    // Report loading while `trusted` resolves, so the popular-only list does not flash first.
    isLoading: hasValidSafe && (trusted === undefined || (currentData === undefined && (isLoading || isFetching))),
    isError: !skip && isError,
    refetch,
    // Only the loading flag is guarded on `popularData`: a background refetch must not flash skeletons
    // over a list that is already on screen, but a failed one must still surface, stale data or not.
    isPopularLoading: hasPopular && popularData === undefined && (popularIsLoading || popularIsFetching),
    isPopularError: hasPopular && popularIsError,
    refetchPopular: hasPopular ? refetchPopular : noop,
    identityKey: identityMatchesChain ? buildIdentityKey(chainId, safeAddress) : '',
  }
}

export default useSpendingLimitTokenOptions
