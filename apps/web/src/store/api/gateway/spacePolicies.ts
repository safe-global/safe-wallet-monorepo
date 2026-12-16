import { cgwApi, type PolicyConfigurationDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

type StoredConfigurationRequest = {
  root: string
  configurations: PolicyConfigurationDto[]
}

type StoredConfigurationRequestArg = {
  spaceId: string
  chainId: string
  safeAddress: string
  root: string
}

// Hand-written until a schema sync generates it: regenerating for one endpoint pulls in every other staging change
const policiesApi = cgwApi.injectEndpoints({
  endpoints: (build) => ({
    getStoredConfigurationRequest: build.query<StoredConfigurationRequest, StoredConfigurationRequestArg>({
      query: ({ spaceId, chainId, safeAddress, root }) => ({
        url: `/v1/spaces/${spaceId}/chains/${chainId}/safes/${safeAddress}/policies/requests/${root}`,
      }),
      providesTags: ['spaces'],
    }),
  }),
})

export const {
  useSpacePoliciesGetActivePoliciesV1Query,
  useSpacePoliciesGetPendingPoliciesV1Query,
  usePoliciesCreateConfigurationRequestV1Mutation,
  useGetStoredConfigurationRequestQuery,
} = policiesApi.enhanceEndpoints({
  addTagTypes: ['delegates', 'pendingPolicies'],
  endpoints: {
    // Proposers are delegates, so adding or removing one refetches the policies.
    spacePoliciesGetActivePoliciesV1: { providesTags: ['spaces', 'delegates'] },
    spacePoliciesGetPendingPoliciesV1: { providesTags: ['spaces', 'pendingPolicies'] },
    // A pending change lists its recipients from the stored request, which is saved after its transaction is signed.
    policiesCreateConfigurationRequestV1: { invalidatesTags: ['pendingPolicies'] },
  },
})
