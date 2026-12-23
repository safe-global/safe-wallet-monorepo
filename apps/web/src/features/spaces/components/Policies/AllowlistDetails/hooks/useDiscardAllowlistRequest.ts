import { useRef } from 'react'
import { usePoliciesDeleteConfigurationRequestV1Mutation } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { DISCARD_ERROR } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { Errors, logError } from '@/services/exceptions'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { useAppDispatch } from '@/store'
import { showNotification } from '@/store/notificationsSlice'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { ALLOWLIST_CHANGE_TYPE } from '../../utils/allowlistTracking'

/** Deletes the stored request of an expired change in CGW, so its row leaves the table. Unset while it cannot. */
export const useDiscardAllowlistRequest = (policy: ActiveAllowlistPolicy): (() => Promise<void>) | undefined => {
  const spaceId = useCurrentSpaceId()
  const dispatch = useAppDispatch()
  const [deleteRequest, { isLoading }] = usePoliciesDeleteConfigurationRequestV1Mutation()
  // The refetch still serves the deleted root for a moment after the DELETE resolves
  const discardedRoot = useRef<string | undefined>(undefined)
  const { root, operation } = policy.scheduledChange ?? {}
  const { chainId, address: safeAddress } = policy.safe

  if (!spaceId || !root || !operation || isLoading || root === discardedRoot.current) {
    return undefined
  }

  return async () => {
    discardedRoot.current = root
    try {
      await deleteRequest({ spaceId, chainId, safeAddress, root }).unwrap()
      // Tracked here: the change type is not in the DELETE args or response
      trackEvent(POLICY_EVENTS.RECIPIENT_ALLOWLIST_REQUEST_DISCARDED, {
        [MixpanelEventParams.CHAIN_ID]: chainId,
        [MixpanelEventParams.CHANGE_TYPE]: ALLOWLIST_CHANGE_TYPE[operation],
      })
    } catch (e) {
      logError(Errors._661, e)
      discardedRoot.current = undefined
      dispatch(showNotification({ variant: 'error', message: DISCARD_ERROR, groupKey: 'allowlist-discard' }))
    }
  }
}
