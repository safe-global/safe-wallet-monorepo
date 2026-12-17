import { skipToken } from '@reduxjs/toolkit/query'
import { useMemo } from 'react'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import { flattenSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import { useSpaceSafes } from '../public/hooks/useSpaceSafes'
import useCurrency from '@/hooks/useCurrency'

type SafePair = { chainId: string; address: string }

export const useSpaceSafesWithQueue = () => {
  const { allSafes, isLoading: isLoadingSafes } = useSpaceSafes()
  const currency = useCurrency()

  // Same args as AggregatedBalance so both subscribe to the same cache entry —
  // the dashboard then only fetches overviews once.
  const safeItems = useMemo(() => flattenSafeItems(allSafes), [allSafes])
  const { data: overviews, isLoading } = useGetMultipleSafeOverviewsQuery(
    currency ? { safes: safeItems, currency } : skipToken,
  )
  const isLoadingOverviews = isLoading || !currency

  const safesWithQueue = useMemo(() => {
    if (!overviews) {
      return []
    }

    return overviews.reduce<SafePair[]>((result, overview) => {
      if (overview.queued > 0) {
        result.push({ chainId: overview.chainId, address: overview.address.value })
      }
      return result
    }, [])
  }, [overviews])

  return {
    safesWithQueue,
    isLoading: isLoadingSafes || isLoadingOverviews,
  }
}
