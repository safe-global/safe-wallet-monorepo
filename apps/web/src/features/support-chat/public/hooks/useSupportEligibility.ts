import { getSupportIdentityKey } from '../../utils/supportIdentity'
import { useAuthGetMeV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/auth'
import { skipToken } from '@reduxjs/toolkit/query'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { supportApi } from '@safe-global/store/gateway/support'

/** Read the same CGW decision used to select the widget; never infer it from a route or plan label. */
export function useSupportEligibility(enabled: boolean): boolean | undefined {
  const signedIn = useAppSelector(isAuthenticated)
  const { currentData: user, isError } = useAuthGetMeV1Query(undefined, {
    skip: !enabled || !signedIn,
  })
  const identityKey = signedIn && !isError ? getSupportIdentityKey(user) : undefined
  const {
    currentData,
    isError: eligibilityError,
    isFetching,
  } = supportApi.useGetSupportEligibilityQuery(enabled && identityKey ? identityKey : skipToken, {
    refetchOnMountOrArgChange: true,
  })
  if (!enabled || !identityKey || eligibilityError || isFetching) return undefined
  return currentData?.supportEligible
}
