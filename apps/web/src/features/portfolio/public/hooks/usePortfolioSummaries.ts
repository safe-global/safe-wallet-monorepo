import { useCallback, useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import {
  portfolioSummariesRtkApi,
  usePortfolioGetSummariesForManyQuery,
} from '@safe-global/store/gateway/portfolioSummaries'
import type { PortfolioSummary } from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import useChains from '@/hooks/useChains'
import { type RootState, useAppSelector } from '@/store'
import { selectCurrency, selectTokenList, type TOKEN_LISTS } from '@/store/settingsSlice'
import { makeSafeOverviewTag, makeSafeTag } from '@/store/api/gateway'
import { isTrustedTokenList } from '@/utils/tokenList'

export type SafeRef = { chainId: string; address: string }

type CachedSummaries = { trusted: boolean; summaries: PortfolioSummary[]; fetchedAt: number }

const toSortedSafeIds = (safes: SafeRef[]): string[] =>
  Array.from(new Set(safes.map((safe) => makeSafeTag(safe.chainId, safe.address)))).sort()

// The token list setting is global, but a chain without a default token list always loads all tokens, so one list of Safes can need both values
const splitByTrusted = (safes: SafeRef[], chains: Map<string, Chain>, tokenList: TOKEN_LISTS) => {
  const knownSafes = safes.filter((safe) => chains.has(safe.chainId))
  const isTrusted = (safe: SafeRef) => {
    const chain = chains.get(safe.chainId)
    return chain !== undefined && isTrustedTokenList(chain, tokenList)
  }
  return {
    trusted: toSortedSafeIds(knownSafes.filter(isTrusted)),
    untrusted: toSortedSafeIds(knownSafes.filter((safe) => !isTrusted(safe))),
  }
}

const summaryKey = (trusted: boolean, chainId: string, address: string) =>
  `${trusted}:${makeSafeOverviewTag(chainId, address)}`

// Every cached summaries list in the user's currency, from any screen
const selectCachedSummaries = (state: RootState): CachedSummaries[] => {
  const currency = selectCurrency(state)
  const { util, endpoints } = portfolioSummariesRtkApi
  return util
    .selectCachedArgsForQuery(state, 'portfolioGetSummariesForMany')
    .filter((args) => args.currency === currency)
    .flatMap((args) => {
      const { data, fulfilledTimeStamp } = endpoints.portfolioGetSummariesForMany.select(args)(state)
      return data && fulfilledTimeStamp
        ? [{ trusted: args.trusted, summaries: data, fetchedAt: fulfilledTimeStamp }]
        : []
    })
}

const isSameCache = (a: CachedSummaries[], b: CachedSummaries[]) =>
  a.length === b.length &&
  a.every((entry, i) => entry.summaries === b[i].summaries && entry.fetchedAt === b[i].fetchedAt)

type CachedSummary = { summary: PortfolioSummary; fetchedAt: number }

const snapshotTime = ({ summary }: CachedSummary) => (summary.snapshot ? Date.parse(summary.snapshot.updatedAt) : NaN)

// CGW's snapshot time orders totals even when a slow request lands last; the fetch time only breaks ties or covers tx_service rows
const isNewer = (candidate: CachedSummary, current: CachedSummary) => {
  const candidateTime = snapshotTime(candidate)
  const currentTime = snapshotTime(current)
  if (!Number.isNaN(candidateTime) && !Number.isNaN(currentTime) && candidateTime !== currentTime) {
    return candidateTime > currentTime
  }
  return candidate.fetchedAt > current.fetchedAt
}

const pickNewest = (cached: CachedSummaries[]) => {
  const newest = new Map<string, CachedSummary>()
  for (const { trusted, summaries, fetchedAt } of cached) {
    for (const summary of summaries) {
      const key = summaryKey(trusted, summary.chainId, summary.address)
      const current = newest.get(key)
      const candidate = { summary, fetchedAt }
      if (!current || isNewer(candidate, current)) newest.set(key, candidate)
    }
  }
  return newest
}

/** Summaries of the Safes on the configured chains; `getSummary` returns the newest one any screen fetched. */
const usePortfolioSummaries = (safes: SafeRef[]) => {
  const { configs, loading: chainsLoading } = useChains()
  const currency = useAppSelector(selectCurrency)
  const tokenList = useAppSelector(selectTokenList)
  const cached = useAppSelector(selectCachedSummaries, isSameCache)

  const chains = useMemo(() => new Map(configs.map((chain) => [chain.chainId, chain])), [configs])

  const requestedSafes = useMemo(() => splitByTrusted(safes, chains, tokenList), [safes, chains, tokenList])

  // Not polled: CGW caches the snapshot briefly, so each poll would be a paid Zerion call (see useRefetchBalances)
  const trustedQuery = usePortfolioGetSummariesForManyQuery(
    requestedSafes.trusted.length > 0 ? { safes: requestedSafes.trusted, currency, trusted: true } : skipToken,
  )
  const untrustedQuery = usePortfolioGetSummariesForManyQuery(
    requestedSafes.untrusted.length > 0 ? { safes: requestedSafes.untrusted, currency, trusted: false } : skipToken,
  )

  const newestSummaries = useMemo(() => pickNewest(cached), [cached])

  const getSummary = useCallback(
    (chainId: string, address: string): PortfolioSummary | undefined => {
      const chain = chains.get(chainId)
      if (!chain) return undefined
      return newestSummaries.get(summaryKey(isTrustedTokenList(chain, tokenList), chainId, address))?.summary
    },
    [chains, newestSummaries, tokenList],
  )

  // currentData, not data: data keeps the previous args' result after a token list, currency or Safe change
  const isLoading =
    Boolean(chainsLoading) ||
    (trustedQuery.isFetching && !trustedQuery.currentData) ||
    (untrustedQuery.isFetching && !untrustedQuery.currentData)
  const isError = trustedQuery.isError || untrustedQuery.isError

  const { refetch: refetchTrusted } = trustedQuery
  const { refetch: refetchUntrusted } = untrustedQuery
  const hasTrusted = requestedSafes.trusted.length > 0
  const hasUntrusted = requestedSafes.untrusted.length > 0
  // A skipped query can't be refetched
  const refetch = useCallback(() => {
    if (hasTrusted) refetchTrusted()
    if (hasUntrusted) refetchUntrusted()
  }, [hasTrusted, hasUntrusted, refetchTrusted, refetchUntrusted])

  return useMemo(() => ({ getSummary, isLoading, isError, refetch }), [getSummary, isLoading, isError, refetch])
}

export type PortfolioSummaries = ReturnType<typeof usePortfolioSummaries>

export default usePortfolioSummaries
