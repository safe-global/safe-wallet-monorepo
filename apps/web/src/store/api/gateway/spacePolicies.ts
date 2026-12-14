import { cgwApi, type PolicyConfigurationDto, type SafeRefDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

// Type these from codegen once CGW's per-request endpoint (cgw#3933) is in the generated types.
export type ConfigurationRequestStatus =
  | 'queued'
  | 'processing'
  | 'delay'
  | 'ready'
  | 'applied'
  | 'cancelled'
  | 'expired'
  | 'failed'
  | 'replaced'
  | 'rejected'
  // Only the Safe's latest applied removal: the guard is still on, its removal is queued, or it is off.
  | 'guard-removal'
  | 'guard-removal-pending'
  | 'removed'

export type LinkedTransactionDto = {
  /** `null` for an apply or a cancel known only from its event. */
  safeTxHash: string | null
  transactionHash: string | null
  nonce: number | null
  confirmations: number | null
  confirmationsRequired: number | null
  isExecuted: boolean
  /** Not executed, and its nonce is the Safe's next one. */
  canRunNow: boolean
  executedAt: number | null
}

/** One stored request: a Safe transaction and the root of the configurations it requests. Times are Unix seconds. */
export type ConfigurationRequestDto = {
  safe: SafeRefDto
  /** The Safe transaction the request was stored for, which identifies it. */
  safeTxHash: string
  /** `setup`: a first setup, whose `configureImmediately` applies the root at once. `removal`: deletes every rule. */
  kind: 'request' | 'setup' | 'removal'
  guard: string | null
  root: string
  configurations: PolicyConfigurationDto[]
  status: ConfigurationRequestStatus
  requestedAt: number | null
  readyAt: number | null
  expiresAt: number | null
  createdAt: number
  transactions: {
    request: LinkedTransactionDto
    /** `applyConfiguration` calls of the root: queued ones while the request is active, then the executed one. */
    apply: LinkedTransactionDto[]
    /** `invalidateRoot` calls of the root, by the same rule. */
    cancel: LinkedTransactionDto[]
    /** `setGuard(0)` + `setModuleGuard(0)` calls after an applied removal; empty on other rows. */
    guardRemoval: LinkedTransactionDto[]
  }
}

export type SpacePoliciesGetConfigurationRequestsV1ApiArg = {
  spaceId: string
  /** CAIP-10 Safes; every Safe of the Space when unset. */
  safes?: string[]
}

const spacePoliciesApi = cgwApi
  .enhanceEndpoints({
    addTagTypes: ['delegates', 'pendingPolicies'],
    endpoints: {
      // Proposers are delegates, so adding or removing one refetches the policies.
      spacePoliciesGetActivePoliciesV1: { providesTags: ['spaces', 'delegates'] },
      spacePoliciesGetPendingPoliciesV1: { providesTags: ['spaces', 'pendingPolicies'] },
      // A pending change lists its recipients from the stored request, which is saved after its transaction is signed.
      policiesCreateConfigurationRequestV1: { invalidatesTags: ['pendingPolicies'] },
    },
  })
  .injectEndpoints({
    endpoints: (build) => ({
      spacePoliciesGetConfigurationRequestsV1: build.query<
        ConfigurationRequestDto[],
        SpacePoliciesGetConfigurationRequestsV1ApiArg
      >({
        query: ({ spaceId, safes }) => ({ url: `/v1/spaces/${spaceId}/policies/requests`, params: { safes } }),
        providesTags: ['spaces', 'pendingPolicies'],
      }),
    }),
  })

export const {
  useSpacePoliciesGetActivePoliciesV1Query,
  useSpacePoliciesGetPendingPoliciesV1Query,
  useSpacePoliciesGetConfigurationRequestsV1Query,
  usePoliciesCreateConfigurationRequestV1Mutation,
} = spacePoliciesApi
