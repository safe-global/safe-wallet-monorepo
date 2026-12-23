import { useMemo } from 'react'
import { useSpaceSafesGetV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useIsSafeProEnabled } from '@/hooks/useIsSafeProEnabled'
import useSafeInfo from '@/hooks/useSafeInfo'
import { isSponsoringWithheld } from '../../hooks/billing/entitlements'
import type { SponsoredTxsMeter } from '../../hooks/billing/types'
import { useCurrentSpaceId } from './useCurrentSpaceId'
import { useSpacePlan } from '../../hooks/useSpacePlan'

export type SafeSponsoredTxs = {
  /** SAFE_PRO is on for this chain: the transaction flow talks about sponsored transactions and Safe Pro. */
  isEnabled: boolean
  /** The current Safe sits in a Workspace with a live plan, so its sponsored transactions come from that plan. */
  isPro: boolean
  /** The Safe's plan is a trial that sponsors nothing until it is paid; false for a trial that keeps its quota. */
  isSponsoringWithheld: boolean
  meter: SponsoredTxsMeter | null
  /** Sponsored transactions left in the cycle; null when the plan sets no cap or the Safe is not on a plan. */
  left: number | null
  /** The Workspace whose allowance pays for a relay; null unless the Safe is on a plan. */
  spaceId: string | null
  canSponsor: boolean
  isLoading: boolean
  /** The lookup failed for good, so `isPro` cannot be trusted. */
  isError: boolean
}

/** The sponsored-transactions allowance of the Workspace the current Safe belongs to, if it belongs to one. */
export const useSafeSponsoredTxs = (): SafeSponsoredTxs => {
  const isEnabled = useIsSafeProEnabled()
  const isSignedIn = useAppSelector(isAuthenticated)
  const { safe, safeAddress } = useSafeInfo()
  const currentSpaceId = useCurrentSpaceId()
  // Only the current Workspace counts, whatever other Workspaces hold the Safe: one lookup, not one per Workspace.
  const shouldLookup = isEnabled && isSignedIn && Boolean(currentSpaceId && safeAddress && safe.chainId)
  const {
    currentData: spaceSafes,
    isFetching: isSafesFetching,
    isError: isSafesError,
  } = useSpaceSafesGetV1Query({ spaceId: currentSpaceId ?? '' }, { skip: !shouldLookup })
  const isSafesLoading = shouldLookup && isSafesFetching && !spaceSafes
  const isSafeInSpace = useMemo(
    () => (spaceSafes?.safes[safe.chainId] ?? []).some((address) => sameAddress(address, safeAddress)),
    [spaceSafes, safe.chainId, safeAddress],
  )
  const spaceId = shouldLookup && isSafeInSpace ? currentSpaceId : null
  const { plan, sponsoredTxs, isTrialing, isLoading: isPlanLoading, isError: isPlanError } = useSpacePlan(spaceId)

  const isPro = isEnabled && spaceId !== null && plan !== null && sponsoredTxs !== null
  const left = isPro && sponsoredTxs.quota !== null ? Math.max(sponsoredTxs.quota - sponsoredTxs.used, 0) : null

  return {
    isEnabled,
    isPro,
    isSponsoringWithheld: isPro && isSponsoringWithheld(isTrialing, sponsoredTxs),
    meter: isPro ? sponsoredTxs : null,
    left,
    spaceId: isPro ? spaceId : null,
    canSponsor: isPro && (left === null || left > 0),
    isLoading: isEnabled && (isSafesLoading || (spaceId !== null && isPlanLoading)),
    isError: isEnabled && ((shouldLookup && isSafesError) || (spaceId !== null && isPlanError)),
  }
}
