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
import { selectTokenList, type TOKEN_LISTS } from '@/store/settingsSlice'
import { makeSafeOverviewTag, makeSafeTag } from '@/store/api/gateway'
import { isTrustedTokenList } from '@/utils/tokenList'
import useCurrency from '@/hooks/useCurrency'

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

// Every cached summaries list in one currency, from any screen
const selectCachedSummaries = (state: RootState, currency: string | undefined): CachedSummaries[] => {
  if (!currency) {
    return []
  }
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
      if (!current || isNewer(candidate, current)) {
        newest.set(key, candidate)
      }
    }
  }
  return newest
}

const summariesArgs = (safes: string[], currency: string | undefined, trusted: boolean) =>
  safes.length > 0 && currency ? { safes, currency, trusted } : skipToken

const isFirstFetch = (query: { isFetching: boolean; currentData?: unknown }): boolean =>
  query.isFetching && !query.currentData

/** Summaries of the Safes on the configured chains in `currency` (default {@link useCurrency}); loading while it is unknown. */
const usePortfolioSummaries = (safes: SafeRef[], currency?: string) => {
  const { configs, loading: chainsLoading } = useChains()
  const defaultCurrency = useCurrency()
  const fiatCode = currency ?? defaultCurrency
  const tokenList = useAppSelector(selectTokenList)
  const cached = useAppSelector((state: RootState) => selectCachedSummaries(state, fiatCode), isSameCache)

  const chains = useMemo(() => new Map(configs.map((chain) => [chain.chainId, chain])), [configs])

  const requestedSafes = useMemo(() => splitByTrusted(safes, chains, tokenList), [safes, chains, tokenList])

  // Not polled: CGW caches the snapshot briefly, so each poll would be a paid Zerion call (see useRefetchBalances)
  const trustedQuery = usePortfolioGetSummariesForManyQuery(summariesArgs(requestedSafes.trusted, fiatCode, true))
  const untrustedQuery = usePortfolioGetSummariesForManyQuery(summariesArgs(requestedSafes.untrusted, fiatCode, false))

  const newestSummaries = useMemo(() => pickNewest(cached), [cached])

  const getSummary = useCallback(
    (chainId: string, address: string): PortfolioSummary | undefined => {
      const chain = chains.get(chainId)
      if (!chain) {
        return undefined
      }
      return newestSummaries.get(summaryKey(isTrustedTokenList(chain, tokenList), chainId, address))?.summary
    },
    [chains, newestSummaries, tokenList],
  )

  // currentData, not data: data keeps the previous args' result after a token list, currency or Safe change
  const isLoading = Boolean(chainsLoading) || !fiatCode || isFirstFetch(trustedQuery) || isFirstFetch(untrustedQuery)
  const isError = trustedQuery.isError || untrustedQuery.isError

  const { refetch: refetchTrusted } = trustedQuery
  const { refetch: refetchUntrusted } = untrustedQuery
  const hasTrusted = Boolean(fiatCode) && requestedSafes.trusted.length > 0
  const hasUntrusted = Boolean(fiatCode) && requestedSafes.untrusted.length > 0
  // A skipped query can't be refetched
  const refetch = useCallback(() => {
    if (hasTrusted) {
      refetchTrusted()
    }
    if (hasUntrusted) {
      refetchUntrusted()
    }
  }, [hasTrusted, hasUntrusted, refetchTrusted, refetchUntrusted])

  return useMemo(() => ({ getSummary, isLoading, isError, refetch }), [getSummary, isLoading, isError, refetch])
}

export type PortfolioSummaries = ReturnType<typeof usePortfolioSummaries>

export default usePortfolioSummaries
