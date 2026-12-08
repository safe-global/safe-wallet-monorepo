import { cgwClient as api } from '../cgwClient'
export const addTagTypes = ['community'] as const
const injectedRtkApi = api
  .enhanceEndpoints({
    addTagTypes,
  })
  .injectEndpoints({
    endpoints: (build) => ({
      communityCheckEligibilityV1: build.mutation<
        CommunityCheckEligibilityV1ApiResponse,
        CommunityCheckEligibilityV1ApiArg
      >({
        query: (queryArg) => ({ url: `/v1/community/eligibility`, method: 'POST', body: queryArg.eligibilityRequest }),
        invalidatesTags: ['community'],
      }),
    }),
    overrideExisting: false,
  })
export { injectedRtkApi as cgwApi }
export type CommunityCheckEligibilityV1ApiResponse = /** status 200  */ Eligibility
export type CommunityCheckEligibilityV1ApiArg = {
  eligibilityRequest: EligibilityRequest
}
export type Eligibility = {
  requestId: string
  isAllowed: boolean
  isVpn: boolean
}
export type EligibilityRequest = {
  requestId: string
  sealedData: string
}
export const { useCommunityCheckEligibilityV1Mutation } = injectedRtkApi
