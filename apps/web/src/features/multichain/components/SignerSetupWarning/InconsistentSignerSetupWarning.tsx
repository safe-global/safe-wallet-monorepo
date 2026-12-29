import { skipToken } from '@reduxjs/toolkit/query'
import { useIsMultichainSafe } from '../../hooks/useIsMultichainSafe'
import { useCurrentChain } from '@/hooks/useChains'
import { Alert, AlertTitle, AlertDescription, AlertSeverityIcon } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import Track from '@/components/common/Track'
import useSafeAddress from '@/hooks/useSafeAddress'
import { useAppSelector } from '@/store'
import { selectUndeployedSafes } from '@/features/counterfactual/public/store/undeployedSafesSlice'
import { useGetMultipleSafeOverviewsQuery } from '@/store/api/gateway'
import { useAllSafesGrouped } from '@/hooks/safes/useAllSafesGrouped'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { useMemo } from 'react'
import { getDeviatingSetups, getSafeSetups } from '../../public/utils/utils'
import { useRouter } from 'next/router'
import { AppRoutes } from '@/config/routes'
import { ATTENTION_PANEL_EVENTS } from '@/services/analytics/events/attention-panel'
import { useSafeLinkQuery } from '@/hooks/useSafeLinkQuery'
import useCurrency from '@/hooks/useCurrency'

export const InconsistentSignerSetupWarning = () => {
  const router = useRouter()
  const safeLinkQuery = useSafeLinkQuery()
  const isMultichainSafe = useIsMultichainSafe()
  const safeAddress = useSafeAddress()
  const currentChain = useCurrentChain()
  const currency = useCurrency()
  const undeployedSafes = useAppSelector(selectUndeployedSafes)
  const { allMultiChainSafes } = useAllSafesGrouped()

  const multiChainGroupSafes = useMemo(
    () => allMultiChainSafes?.find((account) => sameAddress(safeAddress, account.safes[0].address))?.safes ?? [],
    [allMultiChainSafes, safeAddress],
  )
  const deployedSafes = useMemo(
    () => multiChainGroupSafes.filter((safe) => undeployedSafes[safe.chainId]?.[safe.address] === undefined),
    [multiChainGroupSafes, undeployedSafes],
  )
  const { data: safeOverviews } = useGetMultipleSafeOverviewsQuery(
    currency ? { safes: deployedSafes, currency } : skipToken,
  )

  const safeSetups = useMemo(
    () => getSafeSetups(multiChainGroupSafes, safeOverviews ?? [], undeployedSafes),
    [multiChainGroupSafes, safeOverviews, undeployedSafes],
  )
  const deviatingSetups = getDeviatingSetups(safeSetups, currentChain?.chainId)
  const deviatingChainIds = deviatingSetups.map((setup) => setup?.chainId)

  if (!isMultichainSafe || !deviatingChainIds.length) {
    return
  }

  const handleReviewSigners = () => {
    router.push({
      pathname: AppRoutes.settings.setup,
      query: safeLinkQuery,
    })
  }

  return (
    <Alert variant="warning" outlined={false}>
      <AlertSeverityIcon variant="warning" />
      <AlertTitle className="font-bold">You have different signers across different networks.</AlertTitle>
      <AlertDescription>
        This could break approvals and you may risk losing control of this Safe. First, switch to the affected network
        and review the signer setup for this Safe.
        <div className="mt-4">
          <Track {...ATTENTION_PANEL_EVENTS.REVIEW_SIGNERS}>
            <Button
              variant="outline"
              size="sm"
              className="text-foreground"
              data-testid="review-signers-btn"
              onClick={handleReviewSigners}
            >
              Review signers
            </Button>
          </Track>
        </div>
      </AlertDescription>
    </Alert>
  )
}
