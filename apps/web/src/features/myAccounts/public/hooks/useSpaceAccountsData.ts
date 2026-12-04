import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import useWallet from '@/hooks/wallets/useWallet'
import { flattenSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import type { AllSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import { getRtkQueryErrorMessage } from '@/utils/rtkQuery'
import useCurrency from '@/hooks/useCurrency'

/**
 * Overview loading/error state for a space's Safe accounts. The account rows themselves are rendered
 * by `SafeAccountsTable` (which fetches its own overviews); this hook exists only to drive the
 * surrounding aggregate-balance and setup widgets, which need to know when the overviews resolve.
 */
const useSpaceAccountsData = (safes: AllSafeItems) => {
  const currency = useCurrency()
  const wallet = useWallet()

  const flatSafes = useMemo(() => flattenSafeItems(safes), [safes])

  const { isFetching, error, refetch } = useGetMultipleSafeOverviewsQuery(
    flatSafes.length > 0 && currency ? { safes: flatSafes, currency, walletAddress: wallet?.address } : skipToken,
  )

  return { isLoading: isFetching || !currency, error: error ? getRtkQueryErrorMessage(error) : undefined, refetch }
}

export default useSpaceAccountsData
