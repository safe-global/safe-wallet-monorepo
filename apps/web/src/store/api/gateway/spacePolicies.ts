import { cgwApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

export const {
  useSpacePoliciesGetActivePoliciesV1Query,
  useSpacePoliciesGetPendingPoliciesV1Query,
  usePoliciesCreateConfigurationRequestV1Mutation,
  usePoliciesGetConfigurationRequestV1Query,
} = cgwApi.enhanceEndpoints({
  addTagTypes: ['delegates', 'pendingPolicies'],
  endpoints: {
    // Proposers are delegates, so adding or removing one refetches the policies.
    spacePoliciesGetActivePoliciesV1: { providesTags: ['spaces', 'delegates'] },
    spacePoliciesGetPendingPoliciesV1: { providesTags: ['spaces', 'pendingPolicies'] },
    // A pending change lists its recipients from the stored request, which is saved after its transaction is signed.
    policiesCreateConfigurationRequestV1: { invalidatesTags: ['pendingPolicies'] },
  },
})
