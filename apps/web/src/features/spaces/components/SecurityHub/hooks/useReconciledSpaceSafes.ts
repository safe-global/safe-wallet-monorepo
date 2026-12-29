import { skipToken } from '@reduxjs/toolkit/query'
import { useMemo } from 'react'
import { useSpaceSafes } from '../../../public/hooks/useSpaceSafes'
import { useAppSelector } from '@/store'
import { selectUndeployedSafes } from '@/features/counterfactual/public/store/undeployedSafesSlice'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import type { SecurityServices } from '@/features/security/public/services/securityServices'
import { flattenSafes, getDeployedEntries, reconcileDeployedSafes, toSafeItems } from '../utils'
import type {
  BalanceMap,
  OverviewMap,
  SelectedSafe,
  SpaceSafeEntry,
} from '@safe-global/views/features/spaces/components/SecurityHub/types'
import useCurrency from '@/hooks/useCurrency'

type SecurityHandle = SecurityServices | undefined

export type ReconciledSpaceSafes = {
  isLoadingSpacesSafes: boolean
  /**
   * True while the batch overview query is still in flight (and there are deployed
   * Safes to fetch). Until it resolves, deployment flags are unreconciled and
   * balances are absent — consumers gate the table on this to avoid painting
   * optimistic rows that then flip once CGW responds.
   */
  isLoadingOverviews: boolean
  safes: SpaceSafeEntry[]
  deployedEntries: SelectedSafe[]
  balanceMap: BalanceMap
  overviewMap: OverviewMap
}

/**
 * Fetches the Space's Safes, batches their overviews from CGW, and reconciles
 * "ghost-deployed" chains — entries flagged deployed locally but absent from
 * CGW's response (counterfactual for another Space member). The reconciled
 * `safes` and derived `deployedEntries` feed both the table and the scan queue.
 */
const useReconciledSpaceSafes = (security: SecurityHandle): ReconciledSpaceSafes => {
  const { allSafes, isLoading: isLoadingSpacesSafes } = useSpaceSafes()
  const undeployedSafes = useAppSelector(selectUndeployedSafes)
  const currency = useCurrency()

  const rawSafes = useMemo(() => flattenSafes(allSafes, undeployedSafes), [allSafes, undeployedSafes])
  const safeItems = useMemo(() => toSafeItems(rawSafes), [rawSafes])

  const { data: overviews, isError: isOverviewsError } = useGetMultipleSafeOverviewsQuery(
    currency ? { safes: safeItems, currency } : skipToken,
    { skip: safeItems.length === 0 },
  )

  // Loading while we have deployed Safes queued but no response yet. An error stops
  // the gate (fall back to optimistic rows rather than an indefinite skeleton).
  const isLoadingOverviews = safeItems.length > 0 && !overviews && !isOverviewsError

  const { confirmedDeployedKeys, balanceMap, overviewMap } = useMemo(() => {
    if (!security || !overviews) {
      return { confirmedDeployedKeys: null, balanceMap: {} as BalanceMap, overviewMap: {} as OverviewMap }
    }

    const confirmed = new Set<string>()
    const { bMap, oMap } = overviews.reduce(
      (acc: { bMap: BalanceMap; oMap: OverviewMap }, ov) => {
        if (!ov.address?.value || !ov.chainId) {
          return acc
        }

        const key = security.scanKey(ov.address.value, ov.chainId)

        confirmed.add(key)

        acc.bMap[key] = ov.fiatTotal
        acc.oMap[key] = { balanceUsd: Number(ov.fiatTotal) || 0, queuedTxCount: ov.queued ?? 0 }

        return acc
      },
      { bMap: {}, oMap: {} },
    )

    return {
      confirmedDeployedKeys: confirmed.size > 0 ? confirmed : null,
      balanceMap: bMap,
      overviewMap: oMap,
    }
  }, [overviews, security])

  const safes = useMemo(
    () => (security ? reconcileDeployedSafes(rawSafes, confirmedDeployedKeys, security.scanKey) : rawSafes),
    [rawSafes, confirmedDeployedKeys, security],
  )

  const deployedEntries = useMemo(() => getDeployedEntries(safes), [safes])

  return { isLoadingSpacesSafes, isLoadingOverviews, safes, deployedEntries, balanceMap, overviewMap }
}

export default useReconciledSpaceSafes
