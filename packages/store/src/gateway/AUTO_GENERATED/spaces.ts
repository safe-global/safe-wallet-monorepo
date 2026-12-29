import { cgwClient as api } from '../cgwClient'
export const addTagTypes = ['spaces', 'transactions'] as const
const injectedRtkApi = api
  .enhanceEndpoints({
    addTagTypes,
  })
  .injectEndpoints({
    endpoints: (build) => ({
      addressBooksGetAddressBookItemsV1: build.query<
        AddressBooksGetAddressBookItemsV1ApiResponse,
        AddressBooksGetAddressBookItemsV1ApiArg
      >({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book` }),
        providesTags: ['spaces'],
      }),
      addressBooksUpsertAddressBookItemsV1: build.mutation<
        AddressBooksUpsertAddressBookItemsV1ApiResponse,
        AddressBooksUpsertAddressBookItemsV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book`,
          method: 'PUT',
          body: queryArg.upsertAddressBookItemsDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBooksSetContactTagsV1: build.mutation<
        AddressBooksSetContactTagsV1ApiResponse,
        AddressBooksSetContactTagsV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/tags`,
          method: 'PUT',
          body: queryArg.setContactTagsDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBooksCreateTagV1: build.mutation<AddressBooksCreateTagV1ApiResponse, AddressBooksCreateTagV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/tags`,
          method: 'POST',
          body: queryArg.createTagDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBooksRenameTagV1: build.mutation<AddressBooksRenameTagV1ApiResponse, AddressBooksRenameTagV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/tags/${encodeURIComponent(String(queryArg.tagId))}`,
          method: 'PATCH',
          body: queryArg.renameTagDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBooksDeleteTagV1: build.mutation<AddressBooksDeleteTagV1ApiResponse, AddressBooksDeleteTagV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/tags/${encodeURIComponent(String(queryArg.tagId))}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBooksDeleteByAddressV1: build.mutation<
        AddressBooksDeleteByAddressV1ApiResponse,
        AddressBooksDeleteByAddressV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/${encodeURIComponent(String(queryArg.address))}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBookRequestsGetPendingRequestsV1: build.query<
        AddressBookRequestsGetPendingRequestsV1ApiResponse,
        AddressBookRequestsGetPendingRequestsV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/requests`,
        }),
        providesTags: ['spaces'],
      }),
      addressBookRequestsCreateRequestV1: build.mutation<
        AddressBookRequestsCreateRequestV1ApiResponse,
        AddressBookRequestsCreateRequestV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/requests`,
          method: 'POST',
          body: queryArg.createAddressBookRequestDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBookRequestsApproveRequestV1: build.mutation<
        AddressBookRequestsApproveRequestV1ApiResponse,
        AddressBookRequestsApproveRequestV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/requests/${encodeURIComponent(String(queryArg.requestId))}/approve`,
          method: 'PUT',
        }),
        invalidatesTags: ['spaces'],
      }),
      addressBookRequestsRejectRequestV1: build.mutation<
        AddressBookRequestsRejectRequestV1ApiResponse,
        AddressBookRequestsRejectRequestV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/address-book/requests/${encodeURIComponent(String(queryArg.requestId))}/reject`,
          method: 'PUT',
        }),
        invalidatesTags: ['spaces'],
      }),
      spacesCreateV1: build.mutation<SpacesCreateV1ApiResponse, SpacesCreateV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces`, method: 'POST', body: queryArg.createSpaceDto }),
        invalidatesTags: ['spaces'],
      }),
      spacesGetV1: build.query<SpacesGetV1ApiResponse, SpacesGetV1ApiArg>({
        query: () => ({ url: `/v1/spaces` }),
        providesTags: ['spaces'],
      }),
      spacesCreateSetupV1: build.mutation<SpacesCreateSetupV1ApiResponse, SpacesCreateSetupV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/setup`, method: 'POST', body: queryArg.createSpaceSetupDto }),
        invalidatesTags: ['spaces'],
      }),
      spacesGetSetupV1: build.query<SpacesGetSetupV1ApiResponse, SpacesGetSetupV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.id))}/setup` }),
        providesTags: ['spaces'],
      }),
      spacesUpdateSetupV1: build.mutation<SpacesUpdateSetupV1ApiResponse, SpacesUpdateSetupV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.id))}/setup`,
          method: 'PUT',
          body: queryArg.createSpaceSetupDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      spacesGetOneV1: build.query<SpacesGetOneV1ApiResponse, SpacesGetOneV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.id))}` }),
        providesTags: ['spaces'],
      }),
      spacesUpdateV1: build.mutation<SpacesUpdateV1ApiResponse, SpacesUpdateV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.id))}`,
          method: 'PATCH',
          body: queryArg.updateSpaceDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      spacesDeleteV1: build.mutation<SpacesDeleteV1ApiResponse, SpacesDeleteV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.id))}`, method: 'DELETE' }),
        invalidatesTags: ['spaces'],
      }),
      spaceAuditGetAuditLogV1: build.query<SpaceAuditGetAuditLogV1ApiResponse, SpaceAuditGetAuditLogV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/audit-log`,
          params: {
            cursor: queryArg.cursor,
            event_type: queryArg.eventType,
            actor_user_id: queryArg.actorUserId,
            created_at__gte: queryArg.createdAtGte,
            created_at__lte: queryArg.createdAtLte,
            sort_direction: queryArg.sortDirection,
          },
        }),
        providesTags: ['spaces'],
      }),
      spaceAuditGetAuditLogActorsV1: build.query<
        SpaceAuditGetAuditLogActorsV1ApiResponse,
        SpaceAuditGetAuditLogActorsV1ApiArg
      >({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/audit-log/actors` }),
        providesTags: ['spaces'],
      }),
      spaceSafesCreateV1: build.mutation<SpaceSafesCreateV1ApiResponse, SpaceSafesCreateV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/safes`,
          method: 'POST',
          body: queryArg.createSpaceSafesDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      spaceSafesGetV1: build.query<SpaceSafesGetV1ApiResponse, SpaceSafesGetV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/safes` }),
        providesTags: ['spaces'],
      }),
      spaceSafesDeleteV1: build.mutation<SpaceSafesDeleteV1ApiResponse, SpaceSafesDeleteV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/safes`,
          method: 'DELETE',
          body: queryArg.deleteSpaceSafesDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      spaceSafesGetAllV1: build.query<SpaceSafesGetAllV1ApiResponse, SpaceSafesGetAllV1ApiArg>({
        query: () => ({ url: `/v1/spaces/safes` }),
        providesTags: ['spaces'],
      }),
      spaceSettingsGetV1: build.query<SpaceSettingsGetV1ApiResponse, SpaceSettingsGetV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/settings` }),
        providesTags: ['spaces'],
      }),
      spaceSettingsUpdateV1: build.mutation<SpaceSettingsUpdateV1ApiResponse, SpaceSettingsUpdateV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/settings`,
          method: 'PATCH',
          body: queryArg.updateSpaceSettingsDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      membersInviteUserV1: build.mutation<MembersInviteUserV1ApiResponse, MembersInviteUserV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/invite`,
          method: 'POST',
          body: queryArg.inviteUsersDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      membersAcceptInviteV1: build.mutation<MembersAcceptInviteV1ApiResponse, MembersAcceptInviteV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/accept`,
          method: 'POST',
          body: queryArg.acceptInviteDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      membersDeclineInviteV1: build.mutation<MembersDeclineInviteV1ApiResponse, MembersDeclineInviteV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/decline`,
          method: 'POST',
        }),
        invalidatesTags: ['spaces'],
      }),
      membersRenewInviteV1: build.mutation<MembersRenewInviteV1ApiResponse, MembersRenewInviteV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/${encodeURIComponent(String(queryArg.userId))}/invite/renew`,
          method: 'POST',
        }),
        invalidatesTags: ['spaces'],
      }),
      membersGetUsersV1: build.query<MembersGetUsersV1ApiResponse, MembersGetUsersV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members` }),
        providesTags: ['spaces'],
      }),
      membersSelfRemoveV1: build.mutation<MembersSelfRemoveV1ApiResponse, MembersSelfRemoveV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members`,
          method: 'DELETE',
        }),
        invalidatesTags: ['spaces'],
      }),
      membersGetMembershipV1: build.query<MembersGetMembershipV1ApiResponse, MembersGetMembershipV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/membership` }),
        providesTags: ['spaces'],
      }),
      membersUpdateRoleV1: build.mutation<MembersUpdateRoleV1ApiResponse, MembersUpdateRoleV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/${encodeURIComponent(String(queryArg.userId))}/role`,
          method: 'PATCH',
          body: queryArg.updateRoleDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      membersUpdateAliasV1: build.mutation<MembersUpdateAliasV1ApiResponse, MembersUpdateAliasV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/alias`,
          method: 'PATCH',
          body: queryArg.updateMemberAliasDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      membersRemoveUserV1: build.mutation<MembersRemoveUserV1ApiResponse, MembersRemoveUserV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/members/${encodeURIComponent(String(queryArg.userId))}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['spaces'],
      }),
      spaceCounterfactualSafesGetV1: build.query<
        SpaceCounterfactualSafesGetV1ApiResponse,
        SpaceCounterfactualSafesGetV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/counterfactual-safes`,
        }),
        providesTags: ['spaces'],
      }),
      spaceTransactionsGetTransactionQueueV1: build.query<
        SpaceTransactionsGetTransactionQueueV1ApiResponse,
        SpaceTransactionsGetTransactionQueueV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/transactions/queued`,
          params: {
            status: queryArg.status,
            safes: queryArg.safes,
            chainIds: queryArg.chainIds,
            signers: queryArg.signers,
            conflicting: queryArg.conflicting,
            stale: queryArg.stale,
            search: queryArg.search,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['transactions'],
      }),
      spaceTransactionsProposeTransactionV1: build.mutation<
        SpaceTransactionsProposeTransactionV1ApiResponse,
        SpaceTransactionsProposeTransactionV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/transactions/${encodeURIComponent(String(queryArg.chainId))}/${encodeURIComponent(String(queryArg.safeAddress))}/propose`,
          method: 'POST',
          body: queryArg.spaceProposeTransactionDto,
        }),
        invalidatesTags: ['transactions'],
      }),
      spaceTransactionsGetNotesV1: build.query<
        SpaceTransactionsGetNotesV1ApiResponse,
        SpaceTransactionsGetNotesV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/transactions/notes`,
          params: {
            chainId: queryArg.chainId,
            safeTxHashes: queryArg.safeTxHashes,
          },
        }),
        providesTags: ['transactions'],
      }),
      spaceTransactionsDeleteNoteV1: build.mutation<
        SpaceTransactionsDeleteNoteV1ApiResponse,
        SpaceTransactionsDeleteNoteV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/transactions/notes/${encodeURIComponent(String(queryArg.chainId))}/${encodeURIComponent(String(queryArg.safeTxHash))}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['transactions'],
      }),
      policiesCreateConfigurationRequestV1: build.mutation<
        PoliciesCreateConfigurationRequestV1ApiResponse,
        PoliciesCreateConfigurationRequestV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/chains/${encodeURIComponent(String(queryArg.chainId))}/safes/${encodeURIComponent(String(queryArg.safeAddress))}/policies/requests`,
          method: 'POST',
          body: queryArg.createPolicyConfigurationRequestDto,
        }),
        invalidatesTags: ['spaces'],
      }),
      policiesGetConfigurationRequestV1: build.query<
        PoliciesGetConfigurationRequestV1ApiResponse,
        PoliciesGetConfigurationRequestV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/chains/${encodeURIComponent(String(queryArg.chainId))}/safes/${encodeURIComponent(String(queryArg.safeAddress))}/policies/requests/${encodeURIComponent(String(queryArg.root))}`,
        }),
        providesTags: ['spaces'],
      }),
      policiesDeleteConfigurationRequestV1: build.mutation<
        PoliciesDeleteConfigurationRequestV1ApiResponse,
        PoliciesDeleteConfigurationRequestV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/chains/${encodeURIComponent(String(queryArg.chainId))}/safes/${encodeURIComponent(String(queryArg.safeAddress))}/policies/requests/${encodeURIComponent(String(queryArg.root))}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['spaces'],
      }),
      spacePoliciesGetActivePoliciesV1: build.query<
        SpacePoliciesGetActivePoliciesV1ApiResponse,
        SpacePoliciesGetActivePoliciesV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/policies/active`,
          params: {
            types: queryArg.types,
            safes: queryArg.safes,
          },
        }),
        providesTags: ['spaces'],
      }),
      spacePoliciesGetPendingPoliciesV1: build.query<
        SpacePoliciesGetPendingPoliciesV1ApiResponse,
        SpacePoliciesGetPendingPoliciesV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/policies/pending`,
          params: {
            types: queryArg.types,
            safes: queryArg.safes,
            include_guard_installation: queryArg.includeGuardInstallation,
          },
        }),
        providesTags: ['spaces'],
      }),
      reportsGetReportsV1: build.query<ReportsGetReportsV1ApiResponse, ReportsGetReportsV1ApiArg>({
        query: (queryArg) => ({ url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/reports` }),
        providesTags: ['spaces'],
      }),
      reportsGetReportV1: build.query<ReportsGetReportV1ApiResponse, ReportsGetReportV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/reports/${encodeURIComponent(String(queryArg.period))}`,
        }),
        providesTags: ['spaces'],
      }),
      reportsGetStatementV1: build.query<ReportsGetStatementV1ApiResponse, ReportsGetStatementV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/spaces/${encodeURIComponent(String(queryArg.spaceId))}/reports/${encodeURIComponent(String(queryArg.period))}/statement`,
        }),
        providesTags: ['spaces'],
      }),
    }),
    overrideExisting: false,
  })
export { injectedRtkApi as cgwApi }
export type AddressBooksGetAddressBookItemsV1ApiResponse =
  /** status 200 Address book items retrieved successfully */ SpaceAddressBookDto
export type AddressBooksGetAddressBookItemsV1ApiArg = {
  /** Space UUID to get address book for */
  spaceId: string
}
export type AddressBooksUpsertAddressBookItemsV1ApiResponse =
  /** status 200 Address book updated successfully */ SpaceAddressBookDto
export type AddressBooksUpsertAddressBookItemsV1ApiArg = {
  /** Space UUID to update address book for */
  spaceId: string
  /** Address book items to create or update, including addresses and their labels */
  upsertAddressBookItemsDto: UpsertAddressBookItemsDto
}
export type AddressBooksSetContactTagsV1ApiResponse = /** status 200 Tags set successfully */ SpaceAddressBookDto
export type AddressBooksSetContactTagsV1ApiArg = {
  /** Space UUID containing the address book */
  spaceId: string
  /** The entries to tag, each with its full set of tag names */
  setContactTagsDto: SetContactTagsDto
}
export type AddressBooksCreateTagV1ApiResponse = /** status 201 Tag created successfully */ SpaceAddressBookDto
export type AddressBooksCreateTagV1ApiArg = {
  /** Space UUID containing the address book */
  spaceId: string
  /** The tag name */
  createTagDto: CreateTagDto
}
export type AddressBooksRenameTagV1ApiResponse = /** status 200 Tag renamed successfully */ SpaceAddressBookDto
export type AddressBooksRenameTagV1ApiArg = {
  /** Space UUID containing the address book */
  spaceId: string
  /** ID of the tag to rename */
  tagId: number
  /** The new tag name */
  renameTagDto: RenameTagDto
}
export type AddressBooksDeleteTagV1ApiResponse = unknown
export type AddressBooksDeleteTagV1ApiArg = {
  /** Space UUID containing the address book */
  spaceId: string
  /** ID of the tag to delete */
  tagId: number
}
export type AddressBooksDeleteByAddressV1ApiResponse = unknown
export type AddressBooksDeleteByAddressV1ApiArg = {
  /** Space UUID containing the address book */
  spaceId: string
  /** Address to remove from the address book (0x prefixed hex string) */
  address: string
}
export type AddressBookRequestsGetPendingRequestsV1ApiResponse =
  /** status 200 Pending requests retrieved successfully */ AddressBookRequestsDto
export type AddressBookRequestsGetPendingRequestsV1ApiArg = {
  /** Space UUID */
  spaceId: string
}
export type AddressBookRequestsCreateRequestV1ApiResponse =
  /** status 201 Request created successfully */ AddressBookRequestItemDto
export type AddressBookRequestsCreateRequestV1ApiArg = {
  /** Space UUID */
  spaceId: string
  /** The contact to propose for the space address book */
  createAddressBookRequestDto: CreateAddressBookRequestDto
}
export type AddressBookRequestsApproveRequestV1ApiResponse = unknown
export type AddressBookRequestsApproveRequestV1ApiArg = {
  /** Space UUID */
  spaceId: string
  /** Request ID to approve */
  requestId: number
}
export type AddressBookRequestsRejectRequestV1ApiResponse = unknown
export type AddressBookRequestsRejectRequestV1ApiArg = {
  /** Space UUID */
  spaceId: string
  /** Request ID to reject */
  requestId: number
}
export type SpacesCreateV1ApiResponse = /** status 200 Space created successfully */ CreateSpaceResponse
export type SpacesCreateV1ApiArg = {
  /** Space creation data including the name of the space */
  createSpaceDto: CreateSpaceDto
}
export type SpacesGetV1ApiResponse = /** status 200 User spaces retrieved successfully */ GetSpaceResponse[]
export type SpacesGetV1ApiArg = void
export type SpacesCreateSetupV1ApiResponse = /** status 201  */ SpaceSetupCheckoutDto
export type SpacesCreateSetupV1ApiArg = {
  createSpaceSetupDto: CreateSpaceSetupDto
}
export type SpacesGetSetupV1ApiResponse = /** status 200  */ SpaceSetupDto
export type SpacesGetSetupV1ApiArg = {
  /** Space UUID */
  id: string
}
export type SpacesUpdateSetupV1ApiResponse = /** status 200  */ SpaceSetupCheckoutDto
export type SpacesUpdateSetupV1ApiArg = {
  /** Space UUID */
  id: string
  createSpaceSetupDto: CreateSpaceSetupDto
}
export type SpacesGetOneV1ApiResponse = /** status 200 Space information retrieved successfully */ GetSpaceResponse
export type SpacesGetOneV1ApiArg = {
  /** Space UUID */
  id: string
}
export type SpacesUpdateV1ApiResponse = /** status 200 Space updated successfully */ UpdateSpaceResponse
export type SpacesUpdateV1ApiArg = {
  /** Space UUID to update */
  id: string
  /** Space update data including new name or other properties */
  updateSpaceDto: UpdateSpaceDto
}
export type SpacesDeleteV1ApiResponse = unknown
export type SpacesDeleteV1ApiArg = {
  /** Space UUID to delete */
  id: string
}
export type SpaceAuditGetAuditLogV1ApiResponse = /** status 200 Paginated audit log entries */ SpaceAuditLogPage
export type SpaceAuditGetAuditLogV1ApiArg = {
  /** Space UUID */
  spaceId: string
  /** Pagination cursor for retrieving the next set of results */
  cursor?: string
  /** Comma-separated list of event types to filter by */
  eventType?: string
  /** Filter by acting user id */
  actorUserId?: number
  /** ISO 8601 lower bound (inclusive) on event creation time */
  createdAtGte?: string
  /** ISO 8601 upper bound (inclusive) on event creation time */
  createdAtLte?: string
  /** Sort direction over (created_at, id). Defaults to desc. */
  sortDirection?: 'asc' | 'desc'
}
export type SpaceAuditGetAuditLogActorsV1ApiResponse =
  /** status 200 Distinct audit log actors */ SpaceAuditLogActorDto[]
export type SpaceAuditGetAuditLogActorsV1ApiArg = {
  /** Space UUID */
  spaceId: string
}
export type SpaceSafesCreateV1ApiResponse = unknown
export type SpaceSafesCreateV1ApiArg = {
  /** Space UUID to add Safes to */
  spaceId: string
  /** List of Safe addresses and their chain information to add to the space */
  createSpaceSafesDto: CreateSpaceSafesDto
}
export type SpaceSafesGetV1ApiResponse = /** status 200 Space Safes retrieved successfully */ GetSpaceSafeResponse
export type SpaceSafesGetV1ApiArg = {
  /** Space UUID to get Safes for */
  spaceId: string
}
export type SpaceSafesDeleteV1ApiResponse = unknown
export type SpaceSafesDeleteV1ApiArg = {
  /** Space UUID to remove Safes from */
  spaceId: string
  /** List of Safe addresses and their chain information to remove from the space */
  deleteSpaceSafesDto: DeleteSpaceSafesDto
}
export type SpaceSafesGetAllV1ApiResponse =
  /** status 200 Safes of all spaces retrieved successfully */ GetSpacesSafesResponse[]
export type SpaceSafesGetAllV1ApiArg = void
export type SpaceSettingsGetV1ApiResponse = /** status 200  */ SpaceSettingsDto
export type SpaceSettingsGetV1ApiArg = {
  /** Space UUID */
  spaceId: string
}
export type SpaceSettingsUpdateV1ApiResponse = /** status 200  */ SpaceSettingsDto
export type SpaceSettingsUpdateV1ApiArg = {
  /** Space UUID */
  spaceId: string
  updateSpaceSettingsDto: UpdateSpaceSettingsDto
}
export type MembersInviteUserV1ApiResponse = /** status 200 Users invited successfully */ Invitation[]
export type MembersInviteUserV1ApiArg = {
  /** Space UUID to invite users to */
  spaceId: string
  /** List of wallet addresses to invite to the space */
  inviteUsersDto: InviteUsersDto
}
export type MembersAcceptInviteV1ApiResponse = unknown
export type MembersAcceptInviteV1ApiArg = {
  /** Space UUID to accept invitation for */
  spaceId: string
  /** Invitation acceptance data including any required confirmation */
  acceptInviteDto: AcceptInviteDto
}
export type MembersDeclineInviteV1ApiResponse = unknown
export type MembersDeclineInviteV1ApiArg = {
  /** Space UUID to decline invitation for */
  spaceId: string
}
export type MembersRenewInviteV1ApiResponse = /** status 200 Invitation renewed successfully */ Invitation
export type MembersRenewInviteV1ApiArg = {
  /** Space UUID containing the invitation */
  spaceId: string
  /** User ID of the invited member */
  userId: number
}
export type MembersGetUsersV1ApiResponse = /** status 200 Space members retrieved successfully */ MembersDto
export type MembersGetUsersV1ApiArg = {
  /** Space UUID to get members for */
  spaceId: string
}
export type MembersSelfRemoveV1ApiResponse = unknown
export type MembersSelfRemoveV1ApiArg = {
  /** Space UUID to remove own membership from */
  spaceId: string
}
export type MembersGetMembershipV1ApiResponse = /** status 200 Membership retrieved successfully */ MemberDto
export type MembersGetMembershipV1ApiArg = {
  /** Space UUID to fetch the caller's membership for */
  spaceId: string
}
export type MembersUpdateRoleV1ApiResponse = unknown
export type MembersUpdateRoleV1ApiArg = {
  /** Space UUID containing the member */
  spaceId: string
  /** User ID of the member to update */
  userId: number
  /** New role information for the member */
  updateRoleDto: UpdateRoleDto
}
export type MembersUpdateAliasV1ApiResponse = unknown
export type MembersUpdateAliasV1ApiArg = {
  /** Space UUID to update own member alias in */
  spaceId: string
  updateMemberAliasDto: UpdateMemberAliasDto
}
export type MembersRemoveUserV1ApiResponse = unknown
export type MembersRemoveUserV1ApiArg = {
  /** Space UUID to remove member from */
  spaceId: string
  /** User ID of the member to remove */
  userId: number
}
export type SpaceCounterfactualSafesGetV1ApiResponse =
  /** status 200 Counterfactual Safes retrieved successfully */ GetCounterfactualSafesResponse
export type SpaceCounterfactualSafesGetV1ApiArg = {
  /** Space UUID */
  spaceId: string
}
export type SpaceTransactionsGetTransactionQueueV1ApiResponse =
  /** status 200 Queue of the Safes in the Space */ SpaceQueuedItemPage
export type SpaceTransactionsGetTransactionQueueV1ApiArg = {
  /** Keep the transactions with one of these statuses, comma-separated. `sign` is a transaction one of the caller wallets still has to sign. */
  status?: string[]
  /** Keep the transactions of these Safes, comma-separated as `{chainId}:{safeAddress}` */
  safes?: string
  /** Keep the transactions on these chains, comma-separated */
  chainIds?: string
  /** Keep the transactions still awaiting a signature from one of these addresses, comma-separated */
  signers?: string
  /** Keep the transactions sharing their nonce with another */
  conflicting?: boolean
  /** Keep the transactions proposed more than 7 days ago */
  stale?: boolean
  /** Keep the transactions whose Safe (address or Space address book name), network name, status, or a signer still to sign (address or name) contains this text, ignoring case. Unlike the filters, it narrows every count. At most 100 characters. */
  search?: string
  /** Return only the first transactions of the queue, by nonce across every Safe (not by age), up to the transactions an unlimited request returns. Without a filter or `search`, only that many are read: `counts` cover only those, and a conflict group cut by the limit is returned in part. With a filter or `search`, the whole queue is read and filtered first, so `counts` cover the whole queue and a conflict group is kept whole, which can return a few more than `limit`. `count` is always the size of the whole queue. */
  limit?: number
  /** Space UUID */
  spaceId: string
}
export type SpaceTransactionsProposeTransactionV1ApiResponse =
  /** status 200 The proposed transaction, with the outcome of its note */ SpaceProposedTransaction
export type SpaceTransactionsProposeTransactionV1ApiArg = {
  chainId: string
  /** The Safe proposing the transaction */
  safeAddress: string
  /** Space UUID */
  spaceId: string
  spaceProposeTransactionDto: SpaceProposeTransactionDto
}
export type SpaceTransactionsGetNotesV1ApiResponse = /** status 200  */ WorkspaceNotesDto
export type SpaceTransactionsGetNotesV1ApiArg = {
  chainId: string
  /** The safeTxHashes, comma-separated, at most 100 */
  safeTxHashes: string
  /** Space UUID */
  spaceId: string
}
export type SpaceTransactionsDeleteNoteV1ApiResponse = unknown
export type SpaceTransactionsDeleteNoteV1ApiArg = {
  chainId: string
  safeTxHash: string
  /** Space UUID */
  spaceId: string
}
export type PoliciesCreateConfigurationRequestV1ApiResponse =
  /** status 201  */ CreatePolicyConfigurationRequestResponse
export type PoliciesCreateConfigurationRequestV1ApiArg = {
  /** Space UUID the Safe belongs to */
  spaceId: string
  /** Chain ID where the Safe is deployed */
  chainId: string
  /** Safe contract address, must be registered to the Space */
  safeAddress: string
  createPolicyConfigurationRequestDto: CreatePolicyConfigurationRequestDto
}
export type PoliciesGetConfigurationRequestV1ApiResponse = /** status 200  */ PolicyConfigurationRequestDto
export type PoliciesGetConfigurationRequestV1ApiArg = {
  /** Space UUID the Safe belongs to */
  spaceId: string
  /** Chain ID where the Safe is deployed */
  chainId: string
  /** Safe contract address, must be registered to the Space */
  safeAddress: string
  /** The stored configuration root, a 32-byte hex */
  root: string
}
export type PoliciesDeleteConfigurationRequestV1ApiResponse = unknown
export type PoliciesDeleteConfigurationRequestV1ApiArg = {
  /** Space UUID the Safe belongs to */
  spaceId: string
  /** Chain ID where the Safe is deployed */
  chainId: string
  /** Safe contract address, must be registered to the Space */
  safeAddress: string
  /** The stored configuration root, a 32-byte hex */
  root: string
}
export type SpacePoliciesGetActivePoliciesV1ApiResponse = /** status 200  */ ActivePolicyDto[]
export type SpacePoliciesGetActivePoliciesV1ApiArg = {
  /** Space UUID */
  spaceId: string
  /** The policy types to report, comma-separated. */
  types: string[]
  /** Narrow the read to a subset of the Space's Safes, comma-separated as `{chainId}:{safeAddress}` */
  safes?: string
}
export type SpacePoliciesGetPendingPoliciesV1ApiResponse = /** status 200  */ (
  | ({
      kind: 'queued-transaction'
    } & PendingPolicyDto)
  | ({
      kind: 'guard-installation'
    } & PendingGuardInstallationDto)
  | ({
      kind: 'immediate-guard-policies'
    } & PendingImmediateGuardPoliciesDto)
  | ({
      kind: 'delayed-guard-policies'
    } & PendingDelayedGuardPoliciesDto)
  | ({
      kind: 'guard-policies-cancellation'
    } & PendingGuardPoliciesCancellationDto)
)[]
export type SpacePoliciesGetPendingPoliciesV1ApiArg = {
  /** Space UUID */
  spaceId: string
  /** The policy types to report, comma-separated. `spending-limit` returns queued AllowanceModule changes. A guard type (`allow`, `deny`, `cosigner`, `erc20-transfer`, `multisend`, `native-transfer`) returns the delayed `SafePolicyGuard` configurations that may set a policy of that type, each followed by its queued cancel if there is one. `proposer` and `recovery` return none. */
  types: string[]
  /** Narrow the read to a subset of the Space's Safes, comma-separated as `{chainId}:{safeAddress}` */
  safes?: string[]
  /** Also report the queued `setGuard` and `setModuleGuard` calls that install, replace or remove a `SafePolicyGuard` on each Safe, as `guard-installation` items. */
  includeGuardInstallation?: boolean
}
export type ReportsGetReportsV1ApiResponse = /** status 200  */ ReportsDto
export type ReportsGetReportsV1ApiArg = {
  /** Space UUID */
  spaceId: string
}
export type ReportsGetReportV1ApiResponse = /** status 200  */ ReportDto
export type ReportsGetReportV1ApiArg = {
  /** A month that ended, as YYYY-MM, or `now` for the live balances */
  period: string
  /** Space UUID */
  spaceId: string
}
export type ReportsGetStatementV1ApiResponse = /** status 200  */ ReportStatementDto
export type ReportsGetStatementV1ApiArg = {
  /** A month that ended, as YYYY-MM, or `now` for the live balances */
  period: string
  /** Space UUID */
  spaceId: string
}
export type SpaceAddressBookItemDto = {
  name: string
  address: string
  chainIds: string[]
  /** IDs of the workspace tags assigned to the contact */
  tagIds: number[]
  /** Email or wallet address of the creator, "Unknown user" if the user has no display identity, or "Deleted user" */
  createdBy: string
  /** User ID of the creator */
  createdByUserId: number
  /** Email or wallet address of the last editor, "Unknown user" if the user has no display identity, or "Deleted user" */
  lastUpdatedBy: string
  /** User ID of the last editor */
  lastUpdatedByUserId: number
  createdAt: string
  updatedAt: string
}
export type SpaceAddressBookTagDto = {
  id: number
  name: string
  color: 'slate' | 'clay' | 'rose' | 'lilac' | 'iris' | 'cobalt' | 'sky' | 'lagoon'
  /** Number of contacts that have this tag */
  contactCount: number
}
export type SpaceAddressBookDto = {
  /** Space UUID */
  spaceUuid: string
  data: SpaceAddressBookItemDto[]
  /** All tags defined in the workspace address book */
  tags: SpaceAddressBookTagDto[]
}
export type UpsertAddressBookItem = {
  name: string
  address: string
  chainIds: string[]
  /** Tag names of the contact (replaces the current tags when provided; omit to leave them unchanged) */
  tags?: string[]
}
export type UpsertAddressBookItemsDto = {
  items: UpsertAddressBookItem[]
}
export type SetContactTagsItem = {
  address: string
  /** The full set of tag names for the contact */
  tags: string[]
}
export type SetContactTagsDto = {
  /** At most as many entries as the address book can hold, each address at most once */
  items: SetContactTagsItem[]
}
export type CreateTagDto = {
  name: string
}
export type RenameTagDto = {
  name: string
}
export type AddressBookRequestItemDto = {
  id: number
  name: string
  address: string
  chainIds: string[]
  /** Email or wallet address of the requester, "Unknown user" if the user has no display identity, or "Deleted user" */
  requestedBy: string
  /** User ID of the requester */
  requestedByUserId: number
  /** Email or wallet address of the reviewing admin, "Unknown user", "Deleted user", or null when still PENDING */
  reviewedBy: string | null
  /** User ID of the reviewing admin, null when still PENDING */
  reviewedByUserId: number | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
  updatedAt: string
}
export type AddressBookRequestsDto = {
  /** Space UUID */
  spaceUuid: string
  data: AddressBookRequestItemDto[]
}
export type CreateAddressBookRequestDto = {
  /** Name of the proposed contact */
  name: string
  /** Address of the contact to propose for the space address book */
  address: string
  /** Chain ids the contact applies to (at least one, duplicates are removed) */
  chainIds: string[]
}
export type CreateSpaceResponse = {
  name: string
  /** Space UUID */
  uuid: string
}
export type CreateSpaceDto = {
  name: string
}
export type UserDto = {
  id: number
}
export type SpaceMemberDto = {
  role: 'ADMIN' | 'MEMBER'
  name: string
  invitedBy: number | null
  inviteExpiresAt: string | null
  invitedByName?: string
  status: 'INVITED' | 'ACTIVE' | 'DECLINED'
  user: UserDto
}
export type GetSpaceResponse = {
  /** Space UUID */
  uuid: string
  name: string
  /** Members of the space. A pending (INVITED) member only sees their own membership row here, not the other members. */
  members: SpaceMemberDto[]
  /** Total count of ACTIVE members in the space */
  memberCount: number
  /** Total count of Safes in the space */
  safeCount: number
  /** Experimental features this Workspace has opted into. */
  experimentalFeatures: 'POLICY_RECIPIENT_ALLOWLIST'[]
  /** Status of the onboarding setup, or null for a Workspace created without one. Pending until the trial starts and the setup is applied. */
  setupStatus: ('pending' | 'applied') | null
}
export type SpaceSetupCheckoutDto = {
  /** Space UUID */
  spaceId: string
  /** The checkout to redirect to. Null when no plan was given: the setup is applied already. */
  checkoutUrl: string | null
}
export type SpaceSafeDto = {
  chainId: string
  address: string
}
export type AddressBookItem = {
  name: string
  address: string
  chainIds: string[]
}
export type WalletInviteUserDto = {
  type: 'wallet'
  address: string
  role: 'ADMIN' | 'MEMBER'
  name: string
}
export type EmailInviteUserDto = {
  type: 'email'
  email: string
  role: 'ADMIN' | 'MEMBER'
  name: string
}
export type SpaceSetupSurveyDto = {
  slug: string
  /** Map from page id to selected option keys */
  selections: {
    [key: string]: string[]
  }
}
export type CreateSpaceSetupDto = {
  name: string
  /** The picked trial plan; its checkout starts the trial. Null applies the setup at once, which is refused once billing is enforced. */
  paymentLinkId: string | null
  /** Safes to add when the trial starts. One seat per address, however many chains. */
  safes: SpaceSafeDto[]
  addressBookItems: AddressBookItem[]
  invites: (WalletInviteUserDto | EmailInviteUserDto)[]
  survey: SpaceSetupSurveyDto | null
  /** Where the checkout returns to. Must be on an allowed redirect domain. A `{SPACE_ID}` in its query is replaced with the id of the Workspace, which a first setup does not know before the request. */
  returnUrl: string
}
export type SpaceSetupDto = {
  status: 'pending' | 'applied'
  paymentLinkId: string | null
  safes: SpaceSafeDto[]
  addressBookItems: AddressBookItem[]
  invites: (WalletInviteUserDto | EmailInviteUserDto)[]
  survey: SpaceSetupSurveyDto | null
}
export type UpdateSpaceResponse = {
  /** Space UUID */
  uuid: string
}
export type UpdateSpaceDto = {
  name?: string
  status?: 'ACTIVE'
  /** Replaces the stored set; [] opts out of all. Omit to leave it unchanged. */
  experimentalFeatures?: 'POLICY_RECIPIENT_ALLOWLIST'[]
}
export type SpaceAuditLogEntryDto = {
  /** Monotonic entry id (bigint serialized as string) */
  id: string
  eventType:
    | 'SPACE_CREATED'
    | 'SPACE_UPDATED'
    | 'SPACE_DELETED'
    | 'MEMBER_INVITED'
    | 'MEMBER_INVITE_ACCEPTED'
    | 'MEMBER_INVITE_DECLINED'
    | 'MEMBER_INVITE_RENEWED'
    | 'MEMBER_ROLE_UPDATED'
    | 'MEMBER_ALIAS_UPDATED'
    | 'MEMBER_REMOVED'
    | 'MEMBER_LEFT'
    | 'SAFE_ADDED'
    | 'SAFE_REMOVED'
    | 'ADDRESS_BOOK_UPSERTED'
    | 'ADDRESS_BOOK_DELETED'
    | 'ADDRESS_BOOK_REQUEST_CREATED'
    | 'ADDRESS_BOOK_REQUEST_REJECTED'
    | 'ADDRESS_BOOK_TAGS_UPDATED'
    | 'ADDRESS_BOOK_TAG_CREATED'
    | 'ADDRESS_BOOK_TAG_RENAMED'
    | 'ADDRESS_BOOK_TAG_DELETED'
    | 'TRANSACTION_NOTE_CREATED'
    | 'TRANSACTION_NOTE_DELETED'
  actorUserId: number
  /** Resolved (and masked) display string of the acting user. */
  actor: string
  /** Resolved (and masked) display string of the affected user, when the event has one. */
  targetUser: string | null
  /** Event-specific payload, allowlisted per event type. Clients must treat every field as optional. */
  payload: object
  createdAt: string
}
export type SpaceAuditLogPage = {
  count?: number | null
  next?: string | null
  previous?: string | null
  results: SpaceAuditLogEntryDto[]
}
export type SpaceAuditLogActorDto = {
  actorUserId: number
  /** Resolved (and masked) display string of the actor. */
  actor: string
}
export type CreateSpaceSafesDto = {
  safes: SpaceSafeDto[]
  /** Address book entries to upsert for the added Safes, in the same transaction: if either write fails, neither is kept. */
  addressBookItems?: AddressBookItem[]
}
export type GetSpaceSafeResponse = {
  safes: {
    [key: string]: string[]
  }
}
export type DeleteSpaceSafesDto = {
  safes: SpaceSafeDto[]
}
export type GetSpacesSafesResponse = {
  safes: {
    [key: string]: string[]
  }
  /** Space UUID */
  spaceUuid: string
}
export type SpaceSettingsDto = {
  /** Currency of all values of the Workspace. USD when not set */
  currency: string
}
export type UpdateSpaceSettingsDto = {
  /** Currency of all values of the Workspace. One of GET /v1/balances/supported-fiat-codes */
  currency?: string
}
export type Invitation = {
  userId: number
  name: string
  /** Space UUID */
  spaceUuid: string
  role: 'ADMIN' | 'MEMBER'
  status: 'INVITED' | 'ACTIVE' | 'DECLINED'
  invitedBy: number | null
}
export type InviteUsersDto = {
  users: (WalletInviteUserDto | EmailInviteUserDto)[]
}
export type AcceptInviteDto = {
  name: string
}
export type MemberUser = {
  id: number
  status: 'PENDING' | 'ACTIVE'
  email: string | null
  address: string | null
}
export type MemberDto = {
  id: number
  role: 'ADMIN' | 'MEMBER'
  status: 'INVITED' | 'ACTIVE' | 'DECLINED'
  name: string
  alias?: string | null
  invitedBy: number | null
  inviteExpiresAt?: string | null
  createdAt: string
  updatedAt: string
  user: MemberUser
}
export type MembersDto = {
  members: MemberDto[]
}
export type UpdateRoleDto = {
  role: 'ADMIN' | 'MEMBER'
}
export type UpdateMemberAliasDto = {
  /** The new alias for the member */
  alias: string
}
export type GetCounterfactualSafeItem = {
  address: string
  factoryAddress: string
  masterCopy: string
  saltNonce: string
  safeVersion: string
  threshold: number
  owners: string[]
  fallbackHandler: string | null
  to: string | null
  data: string
  paymentToken: string | null
  payment: string | null
  paymentReceiver: string | null
}
export type GetCounterfactualSafesResponse = {
  safes: {
    [key: string]: GetCounterfactualSafeItem[]
  }
}
export type ConflictHeaderQueuedItem = {
  type: 'CONFLICT_HEADER'
  nonce: number
}
export type LabelQueuedItem = {
  type: 'LABEL'
  label: string
}
export type AddressInfo = {
  value: string
  name?: string | null
  logoUri?: string | null
}
export type CreationTransactionInfo = {
  type: 'Creation'
  humanDescription?: string | null
  creator: AddressInfo
  transactionHash: string
  implementation?: AddressInfo | null
  factory?: AddressInfo
  saltNonce?: string | null
}
export type CustomTransactionInfo = {
  type: 'Custom'
  humanDescription?: string | null
  to: AddressInfo
  dataSize: string
  value?: string | null
  isCancellation: boolean
  methodName?: string | null
}
export type MultiSendTransactionInfo = {
  type: 'Custom'
  humanDescription?: string | null
  to: AddressInfo
  dataSize: string
  value?: string | null
  isCancellation: boolean
  methodName: 'multiSend'
  actionCount: number
}
export type BaseDataDecoded = {
  method: string
  parameters?: DataDecodedParameter[]
}
export type Operation = 0 | 1
export type MultiSend = {
  /** Operation type: 0 for CALL, 1 for DELEGATE */
  operation: Operation
  value: string
  dataDecoded?: BaseDataDecoded
  to: string
  /** Hexadecimal encoded data */
  data: string | null
}
export type DataDecodedParameter = {
  name: string
  type: string
  /** Parameter value - typically a string, but may be an array of strings for array types (e.g., address[], uint256[]) */
  value: string | string[]
  valueDecoded?: BaseDataDecoded | MultiSend[] | null
}
export type DataDecoded = {
  method: string
  parameters?: DataDecodedParameter[] | null
  accuracy?: 'FULL_MATCH' | 'PARTIAL_MATCH' | 'ONLY_FUNCTION_MATCH' | 'NO_MATCH' | 'UNKNOWN'
}
export type AddOwner = {
  type: 'ADD_OWNER'
  owner: AddressInfo
  threshold: number
}
export type ChangeMasterCopy = {
  type: 'CHANGE_MASTER_COPY'
  implementation: AddressInfo
}
export type ChangeThreshold = {
  type: 'CHANGE_THRESHOLD'
  threshold: number
}
export type DeleteGuard = {
  type: 'DELETE_GUARD'
  /** The current guard of the Safe while the transaction is queued, otherwise null */
  guard: AddressInfo | null
}
export type DeleteModuleGuard = {
  type: 'DELETE_MODULE_GUARD'
  /** The current module guard of the Safe while the transaction is queued, otherwise null */
  moduleGuard: AddressInfo | null
}
export type DisableModule = {
  type: 'DISABLE_MODULE'
  module: AddressInfo
}
export type EnableModule = {
  type: 'ENABLE_MODULE'
  module: AddressInfo
}
export type RemoveOwner = {
  type: 'REMOVE_OWNER'
  owner: AddressInfo
  threshold: number
}
export type SetFallbackHandler = {
  type: 'SET_FALLBACK_HANDLER'
  handler: AddressInfo
}
export type SetGuard = {
  type: 'SET_GUARD'
  guard: AddressInfo
}
export type SetModuleGuard = {
  type: 'SET_MODULE_GUARD'
  moduleGuard: AddressInfo
}
export type SwapOwner = {
  type: 'SWAP_OWNER'
  oldOwner: AddressInfo
  newOwner: AddressInfo
}
export type SettingsChangeTransaction = {
  type: 'SettingsChange'
  humanDescription?: string | null
  dataDecoded: DataDecoded
  settingsInfo:
    | AddOwner
    | ChangeMasterCopy
    | ChangeThreshold
    | DeleteGuard
    | DeleteModuleGuard
    | DisableModule
    | EnableModule
    | RemoveOwner
    | SetFallbackHandler
    | SetGuard
    | SetModuleGuard
    | SwapOwner
}
export type Erc20Transfer = {
  type: 'ERC20'
  tokenAddress: string
  value: string
  tokenName?: string | null
  tokenSymbol?: string | null
  logoUri?: string | null
  decimals?: number | null
  trusted?: boolean | null
  imitation: boolean
}
export type Erc721Transfer = {
  type: 'ERC721'
  tokenAddress: string
  tokenId: string
  tokenName?: string | null
  tokenSymbol?: string | null
  logoUri?: string | null
  trusted?: boolean | null
}
export type NativeCoinTransfer = {
  type: 'NATIVE_COIN'
  value?: string | null
}
export type TransferTransactionInfo = {
  type: 'Transfer'
  humanDescription?: string | null
  sender: AddressInfo
  recipient: AddressInfo
  direction: 'INCOMING' | 'OUTGOING' | 'UNKNOWN'
  transferInfo: Erc20Transfer | Erc721Transfer | NativeCoinTransfer
}
export type TokenInfo = {
  /** The token address */
  address: string
  /** The token decimals */
  decimals: number
  /** The logo URI for the token */
  logoUri?: string | null
  /** The token name */
  name: string
  /** The token symbol */
  symbol: string
  /** The token trusted status */
  trusted: boolean
}
export type SwapOrderTransactionInfo = {
  type: 'SwapOrder'
  humanDescription?: string | null
  /** The order UID */
  uid: string
  status: 'presignaturePending' | 'open' | 'fulfilled' | 'cancelled' | 'expired' | 'unknown'
  kind: 'buy' | 'sell' | 'unknown'
  orderClass: 'market' | 'limit' | 'liquidity' | 'unknown'
  /** The timestamp when the order expires */
  validUntil: number
  /** The sell token raw amount (no decimals) */
  sellAmount: string
  /** The buy token raw amount (no decimals) */
  buyAmount: string
  /** The executed sell token raw amount (no decimals) */
  executedSellAmount: string
  /** The executed buy token raw amount (no decimals) */
  executedBuyAmount: string
  /** The sell token of the order */
  sellToken: TokenInfo
  /** The buy token of the order */
  buyToken: TokenInfo
  /** The URL to the explorer page of the order */
  explorerUrl: string
  /** The amount of fees paid for this order. */
  executedFee: string
  /** The token in which the fee was paid, expressed by SURPLUS tokens (BUY tokens for SELL orders and SELL tokens for BUY orders). */
  executedFeeToken: TokenInfo
  /** The (optional) address to receive the proceeds of the trade */
  receiver?: string | null
  owner: string
  /** The App Data for this order */
  fullAppData?: object | null
}
export type BridgeFee = {
  tokenAddress: string
  integratorFee: string
  lifiFee: string
}
export type BridgeAndSwapTransactionInfo = {
  type: 'SwapAndBridge'
  humanDescription?: string | null
  fromToken: TokenInfo
  recipient: AddressInfo
  explorerUrl: string | null
  status: 'NOT_FOUND' | 'INVALID' | 'PENDING' | 'DONE' | 'FAILED' | 'UNKNOWN' | 'AWAITING_EXECUTION'
  substatus:
    | 'WAIT_SOURCE_CONFIRMATIONS'
    | 'WAIT_DESTINATION_TRANSACTION'
    | 'BRIDGE_NOT_AVAILABLE'
    | 'CHAIN_NOT_AVAILABLE'
    | 'REFUND_IN_PROGRESS'
    | 'UNKNOWN_ERROR'
    | 'COMPLETED'
    | 'PARTIAL'
    | 'REFUNDED'
    | 'INSUFFICIENT_ALLOWANCE'
    | 'INSUFFICIENT_BALANCE'
    | 'OUT_OF_GAS'
    | 'EXPIRED'
    | 'SLIPPAGE_EXCEEDED'
    | 'UNKNOWN_FAILED_ERROR'
    | 'UNKNOWN'
    | 'AWAITING_EXECUTION'
  fees: BridgeFee | null
  fromAmount: string
  toChain: string
  toToken: TokenInfo | null
  toAmount: string | null
}
export type SwapTransactionInfo = {
  type: 'Swap'
  humanDescription?: string | null
  recipient: AddressInfo
  fees: BridgeFee | null
  fromToken: TokenInfo
  fromAmount: string
  toToken: TokenInfo
  toAmount: string
  lifiExplorerUrl: string | null
}
export type SwapTransferTransactionInfo = {
  type: 'SwapTransfer'
  humanDescription?: string | null
  sender: AddressInfo
  recipient: AddressInfo
  direction: string
  transferInfo: Erc20Transfer | Erc721Transfer | NativeCoinTransfer
  /** The order UID */
  uid: string
  status: 'presignaturePending' | 'open' | 'fulfilled' | 'cancelled' | 'expired' | 'unknown'
  kind: 'buy' | 'sell' | 'unknown'
  orderClass: 'market' | 'limit' | 'liquidity' | 'unknown'
  /** The timestamp when the order expires */
  validUntil: number
  /** The sell token raw amount (no decimals) */
  sellAmount: string
  /** The buy token raw amount (no decimals) */
  buyAmount: string
  /** The executed sell token raw amount (no decimals) */
  executedSellAmount: string
  /** The executed buy token raw amount (no decimals) */
  executedBuyAmount: string
  /** The sell token of the order */
  sellToken: TokenInfo
  /** The buy token of the order */
  buyToken: TokenInfo
  /** The URL to the explorer page of the order */
  explorerUrl: string
  /** The amount of fees paid for this order. */
  executedFee: string
  /** The token in which the fee was paid, expressed by SURPLUS tokens (BUY tokens for SELL orders and SELL tokens for BUY orders). */
  executedFeeToken: TokenInfo
  /** The (optional) address to receive the proceeds of the trade */
  receiver?: string | null
  owner: string
  /** The App Data for this order */
  fullAppData?: object | null
}
export type DurationAuto = {
  durationType: 'AUTO'
}
export type DurationLimit = {
  durationType: 'LIMIT_DURATION'
  duration: string
}
export type StartTimeAtMining = {
  startType: 'AT_MINING_TIME'
}
export type StartTimeAtEpoch = {
  startType: 'AT_EPOCH'
  epoch: number
}
export type TwapOrderTransactionInfo = {
  type: 'TwapOrder'
  humanDescription?: string | null
  /** The TWAP status */
  status: 'presignaturePending' | 'open' | 'fulfilled' | 'cancelled' | 'expired' | 'unknown'
  kind: 'buy' | 'sell' | 'unknown'
  class?: 'market' | 'limit' | 'liquidity' | 'unknown'
  /** The order UID of the active order, or null if none is active */
  activeOrderUid?: string | null
  /** The timestamp when the TWAP expires */
  validUntil: number
  /** The sell token raw amount (no decimals) */
  sellAmount: string
  /** The buy token raw amount (no decimals) */
  buyAmount: string
  /** The executed sell token raw amount (no decimals), or null if there are too many parts */
  executedSellAmount?: string | null
  /** The executed buy token raw amount (no decimals), or null if there are too many parts */
  executedBuyAmount?: string | null
  /** The executed surplus fee raw amount (no decimals), or null if there are too many parts */
  executedFee?: string | null
  /** The token in which the fee was paid, expressed by SURPLUS tokens (BUY tokens for SELL orders and SELL tokens for BUY orders). */
  executedFeeToken: TokenInfo
  /** The sell token of the TWAP */
  sellToken: TokenInfo
  /** The buy token of the TWAP */
  buyToken: TokenInfo
  /** The address to receive the proceeds of the trade */
  receiver: string
  owner: string
  /** The App Data for this TWAP */
  fullAppData?: object | null
  /** The number of parts in the TWAP */
  numberOfParts: string
  /** The amount of sellToken to sell in each part */
  partSellAmount: string
  /** The amount of buyToken that must be bought in each part */
  minPartLimit: string
  /** The duration of the TWAP interval */
  timeBetweenParts: number
  /** Whether the TWAP is valid for the entire interval or not */
  durationOfPart: DurationAuto | DurationLimit
  /** The start time of the TWAP */
  startTime: StartTimeAtMining | StartTimeAtEpoch
}
export type NativeStakingDepositTransactionInfo = {
  type: 'NativeStakingDeposit'
  humanDescription?: string | null
  status:
    | 'NOT_STAKED'
    | 'ACTIVATING'
    | 'DEPOSIT_IN_PROGRESS'
    | 'ACTIVE'
    | 'EXIT_REQUESTED'
    | 'EXITING'
    | 'EXITED'
    | 'SLASHED'
  estimatedEntryTime: number
  estimatedExitTime: number
  estimatedWithdrawalTime: number
  fee: number
  monthlyNrr: number
  annualNrr: number
  value: string
  numValidators: number
  expectedAnnualReward: string
  expectedMonthlyReward: string
  expectedFiatAnnualReward: number
  expectedFiatMonthlyReward: number
  tokenInfo: TokenInfo
  /** Populated after transaction has been executed */
  validators?: string[] | null
}
export type NativeStakingValidatorsExitTransactionInfo = {
  type: 'NativeStakingValidatorsExit'
  humanDescription?: string | null
  status:
    | 'NOT_STAKED'
    | 'ACTIVATING'
    | 'DEPOSIT_IN_PROGRESS'
    | 'ACTIVE'
    | 'EXIT_REQUESTED'
    | 'EXITING'
    | 'EXITED'
    | 'SLASHED'
  estimatedExitTime: number
  estimatedWithdrawalTime: number
  value: string
  numValidators: number
  tokenInfo: TokenInfo
  validators: string[]
}
export type NativeStakingWithdrawTransactionInfo = {
  type: 'NativeStakingWithdraw'
  humanDescription?: string | null
  value: string
  tokenInfo: TokenInfo
  validators: string[]
}
export type VaultInfo = {
  address: string
  name: string
  description: string
  dashboardUri?: string | null
  logoUri: string
}
export type VaultExtraReward = {
  tokenInfo: TokenInfo
  nrr: number
  claimable: string
  claimableNext: string
}
export type VaultDepositTransactionInfo = {
  type: 'VaultDeposit'
  humanDescription?: string | null
  value: string
  baseNrr: number
  fee: number
  tokenInfo: TokenInfo
  vaultInfo: VaultInfo
  currentReward: string
  additionalRewardsNrr: number
  additionalRewards: VaultExtraReward[]
  expectedMonthlyReward: string
  expectedAnnualReward: string
}
export type VaultRedeemTransactionInfo = {
  type: 'VaultRedeem'
  humanDescription?: string | null
  value: string
  baseNrr: number
  fee: number
  tokenInfo: TokenInfo
  vaultInfo: VaultInfo
  currentReward: string
  additionalRewardsNrr: number
  additionalRewards: VaultExtraReward[]
}
export type MultisigExecutionInfo = {
  type: 'MULTISIG'
  nonce: number
  confirmationsRequired: number
  confirmationsSubmitted: number
  missingSigners?: AddressInfo[] | null
}
export type ModuleExecutionInfo = {
  type: 'MODULE'
  address: AddressInfo
}
export type SafeAppInfo = {
  id: number
  name: string
  url: string
  logoUri?: string | null
}
export type Transaction = {
  txInfo:
    | CreationTransactionInfo
    | CustomTransactionInfo
    | MultiSendTransactionInfo
    | SettingsChangeTransaction
    | TransferTransactionInfo
    | SwapOrderTransactionInfo
    | BridgeAndSwapTransactionInfo
    | SwapTransactionInfo
    | SwapTransferTransactionInfo
    | TwapOrderTransactionInfo
    | NativeStakingDepositTransactionInfo
    | NativeStakingValidatorsExitTransactionInfo
    | NativeStakingWithdrawTransactionInfo
    | VaultDepositTransactionInfo
    | VaultRedeemTransactionInfo
  id: string
  txHash?: string | null
  timestamp: number
  txStatus: 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'AWAITING_CONFIRMATIONS' | 'AWAITING_EXECUTION'
  executionInfo?: (MultisigExecutionInfo | ModuleExecutionInfo) | null
  safeAppInfo?: SafeAppInfo | null
  note?: string | null
}
export type WorkspaceNoteDto = {
  chainId: string
  safeTxHash: string
  /** True when the Workspace plan does not include notes: text, author and createdAt are then null */
  hidden: boolean
  text: string | null
  /** Null when the author is no longer an active member */
  author: string | null
  createdAt: string | null
  /** True when the caller wrote the note */
  isMine: boolean
}
export type SpaceTransactionQueuedItem = {
  type: 'TRANSACTION'
  transaction: Transaction
  conflictType: 'None' | 'HasNext' | 'End'
  /** The Workspace note on this transaction, which only members of the Space can read. Not the public `transaction.note`. */
  note: WorkspaceNoteDto | null
}
export type SpaceQueueSafe = {
  chainId: string
  safeAddress: string
}
export type SpaceQueueSafeCount = {
  chainId: string
  safeAddress: string
  /** Transactions of this Safe on this chain that match every filter but `safes` */
  count: number
}
export type SpaceQueueChainCount = {
  chainId: string
  /** Transactions on this chain that match every filter but `chainIds` */
  count: number
}
export type SpaceQueueSignerCount = {
  address: string
  /** Transactions still awaiting this signer that match every filter but `signers` */
  count: number
}
export type SpaceQueueCounts = {
  /** Transactions that match every filter but the status ones, the sum of execute, sign, blocked and waiting */
  total: number
  /** Fully signed and next in line on their Safe and chain */
  execute: number
  /** Awaiting a signature from one of the caller wallets */
  sign: number
  /** Fully signed but behind an earlier nonce */
  blocked: number
  /** Awaiting signatures from other owners only */
  waiting: number
  /** Sharing their nonce with another transaction */
  conflicting: number
  /** Proposed more than 7 days ago */
  stale: number
  /** Every Safe and chain of the queue read, with how many of its transactions match every filter but `safes` */
  safes: SpaceQueueSafeCount[]
  /** Every chain of the queue read, with how many of its transactions match every filter but `chainIds` */
  chains: SpaceQueueChainCount[]
  /** Every signer a transaction of the queue read still awaits, with how many of those transactions match every filter but `signers` */
  signers: SpaceQueueSignerCount[]
}
export type SpaceQueuedItemPage = {
  /** Size of the whole queue, which can exceed the items returned when the queue is longer than the pages read */
  count: number | null
  /** Always null: the queue is returned in one response */
  next: string | null
  /** Always null: the queue is returned in one response */
  previous: string | null
  /** Queued items, keyed by Safe address and then by chain ID, each list in nonce order. */
  results: {
    [key: string]: {
      [key: string]: (ConflictHeaderQueuedItem | LabelQueuedItem | SpaceTransactionQueuedItem)[]
    }
  }
  /** Space Safes whose queue is missing from this response because their Safe information could not be loaded or the Space exceeds the Safes one request can cover. */
  unavailableSafes: SpaceQueueSafe[]
  /** Faceted counts of the queue read: each applies every filter but its own. The status counts skip the status filters (`status`, `conflicting`, `stale`); `safes`, `chains` and `signers` skip `safes`, `chainIds` and `signers`. The search narrows every count. */
  counts: SpaceQueueCounts
}
export type NativeToken = {
  address: string
  decimals: number
  logoUri: string
  name: string
  symbol: string
  type: 'NATIVE_TOKEN'
}
export type Erc20Token = {
  address: string
  decimals: number
  logoUri: string
  name: string
  symbol: string
  type: 'ERC20'
}
export type Erc721Token = {
  address: string
  decimals: number
  logoUri: string
  name: string
  symbol: string
  type: 'ERC721'
}
export type TransactionData = {
  hexData?: string | null
  dataDecoded?: DataDecoded | null
  to: AddressInfo
  value?: string | null
  /** Operation type: 0 for CALL, 1 for DELEGATE */
  operation: Operation
  trustedDelegateCallTarget?: boolean | null
  addressInfoIndex?: {
    [key: string]: AddressInfo
  } | null
  tokenInfoIndex?: {
    [key: string]: NativeToken | Erc20Token | Erc721Token
  } | null
}
export type MultisigConfirmationDetails = {
  signer: AddressInfo
  signature?: string | null
  submittedAt: number
}
export type MultisigExecutionDetails = {
  type: 'MULTISIG'
  submittedAt: number
  nonce: number
  safeTxGas: string
  baseGas: string
  gasPrice: string
  gasToken: string
  fee: string
  payment: string
  refundReceiver: AddressInfo
  safeTxHash: string
  executor?: AddressInfo | null
  signers: AddressInfo[]
  confirmationsRequired: number
  confirmations: MultisigConfirmationDetails[]
  rejectors: AddressInfo[]
  gasTokenInfo?: (NativeToken | Erc20Token | Erc721Token) | null
  trusted: boolean
  proposer?: AddressInfo | null
  proposedByDelegate?: AddressInfo | null
}
export type ModuleExecutionDetails = {
  type: 'MODULE'
  address: AddressInfo
}
export type SpaceProposedTransaction = {
  txInfo:
    | CreationTransactionInfo
    | CustomTransactionInfo
    | MultiSendTransactionInfo
    | SettingsChangeTransaction
    | TransferTransactionInfo
    | SwapOrderTransactionInfo
    | BridgeAndSwapTransactionInfo
    | SwapTransactionInfo
    | SwapTransferTransactionInfo
    | TwapOrderTransactionInfo
    | NativeStakingDepositTransactionInfo
    | NativeStakingValidatorsExitTransactionInfo
    | NativeStakingWithdrawTransactionInfo
    | VaultDepositTransactionInfo
    | VaultRedeemTransactionInfo
  safeAddress: string
  txId: string
  executedAt?: number | null
  txStatus: 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'AWAITING_CONFIRMATIONS' | 'AWAITING_EXECUTION'
  txData?: TransactionData | null
  detailedExecutionInfo?: (MultisigExecutionDetails | ModuleExecutionDetails) | null
  txHash?: string | null
  safeAppInfo?: SafeAppInfo | null
  note?: string | null
  /** The note saved with the proposal: null when none was sent, or when the transaction was proposed but its note could not be saved */
  workspaceNote: WorkspaceNoteDto | null
}
export type NestedTransactionDto = {
  to?: string | null
  value: string
  data?: string | null
  /** Operation type: 0 for CALL, 1 for DELEGATE */
  operation: Operation
  safeTxGas: string
  baseGas: string
  gasPrice: string
  gasToken?: string | null
  refundReceiver?: string | null
  /** The nested Safe's nonce */
  nonce: string
  /** A public note. Rejected with text on a chain with Workspace notes, where public notes are read-only. */
  notes?: string | null
}
export type DeclaredAttributionDto = {
  /** Where the user started the request. Known values: NATIVE_TRANSFER, NATIVE_BATCH, SAFE_APP, WALLET_CONNECT, WIDGET, DIRECT, MCP, CLI. Truncated to 64 characters. */
  channel?: string | null
  /** App name. Truncated to 256 characters. */
  appName?: string | null
  /** App origin and path. Truncated to 2048 characters. */
  appUrl?: string | null
  /** ID of a listed Safe App. */
  appId?: number | null
}
export type SpaceProposeTransactionDto = {
  to: string
  value: string
  data?: string | null
  nonce: string
  /** Operation type: 0 for CALL, 1 for DELEGATE */
  operation: Operation
  safeTxGas: string
  baseGas: string
  gasPrice: string
  gasToken: string
  refundReceiver?: string | null
  safeTxHash: string
  sender: string
  signature?: string | null
  /** JSON origin metadata, such as `name`, `url` and a public `note`. A `note` with text is rejected on a chain with Workspace notes, where public notes are read-only. */
  origin?: string | null
  /** A child transaction for a second Safe, authorised by the parent transaction being an `approveHash` call committing to its hash. Unknown keys are rejected. */
  nestedTransaction?: NestedTransactionDto | null
  /** Where the request came from, as reported by the client. */
  declared?: DeclaredAttributionDto | null
  /** A note readable by Workspace members only, saved on the transaction (on the child transaction of a nested proposal). Markup is stripped. */
  workspaceNote?: string | null
}
export type WorkspaceNotesDto = {
  notes: WorkspaceNoteDto[]
}
export type CreatePolicyConfigurationRequestResponse = {
  /** The stored configuration root */
  root: string
}
export type PolicyConfigurationRequestErrorResponse = {
  /** Stable identifier of why the request is rejected. Clients MUST branch on this value, not on `message`. Absent from the other 422s (invalid input, unsupported chain, unknown policy contract). */
  code?:
    | 'TRANSACTION_UNKNOWN'
    | 'TRANSACTION_SUPERSEDED'
    | 'SAFE_TX_HASH_MISMATCH'
    | 'NOT_REQUEST_CONFIGURATION'
    | 'NOT_SAFE_GUARD'
    | 'ROOT_NOT_PENDING'
    | 'NOT_SIGNED'
    | 'ROOT_ON_CHAIN'
    | 'ROOT_QUEUED'
  /** Human-readable description of the error. Informational only; do not parse. */
  message: string
  statusCode: number
}
export type PolicyConfigurationDto = {
  /** Contract the guarded call targets */
  target: string
  /** 4-byte function selector */
  selector: string
  /** 0 = CALL, 1 = DELEGATECALL */
  operation: 0 | 1
  /** Policy contract to bind. The zero address removes the policy of this access. */
  policy: string
  /** Policy payload, abi-encoded as passed to the guard. At most 64 KiB (65,536 bytes). */
  data: string
}
export type CreatePolicyConfigurationRequestDto = {
  /** The configurations whose root, keccak256(abi.encode(Configuration[])), the Safe transaction requests */
  configurations: PolicyConfigurationDto[]
  /** Hash of the Safe transaction calling requestConfiguration(root) on the Safe's policy guard, directly or in a MultiSend batch. Queued, and confirmed by a current owner or proposed by a proposer of one, or executed and confirmed by a current owner. */
  safeTxHash: string
}
export type PolicyConfigurationRequestDto = {
  /** The stored configuration root, keccak256(abi.encode(Configuration[])) */
  root: string
  /** The configurations behind the root, in the order the root hashes them */
  configurations: PolicyConfigurationDto[]
}
export type ModuleEnforcementDto = {
  via: 'module'
  /** The module enforcing the policy */
  moduleAddress: string
}
export type PolicyContractsDto = {
  /** The policy implementation the guard delegates to */
  policyContract: string
  /** The SafePolicyGuard deployment */
  safePolicyGuard: string
}
export type GuardSlotsDto = {
  transactionGuard?: PolicyContractsDto
  moduleGuard?: PolicyContractsDto
}
export type PolicyAccessDto = {
  /** The contract the governed calls target */
  target: string
  /** The 4-byte function selector of the governed calls */
  selector: string
  operation: 'CALL' | 'DELEGATECALL'
}
export type GuardEnforcementDto = {
  via: 'guard'
  guards: GuardSlotsDto
  /** The calls the guard applies the policy to */
  access: PolicyAccessDto
}
export type OffChainEnforcementDto = {
  /** Nothing on chain enforces the policy, so it is access rather than an audited restriction */
  via: 'offchain'
  /** Where the grant is held */
  source: 'delegates'
}
export type NativeTokenMetadataDto = {
  address: string
  decimals: number
  logoUri: string
  name: string
  symbol: string
  /** Whether the Transaction Service lists the token in one of its imported token lists */
  trusted: boolean
  type: 'NATIVE_TOKEN'
}
export type Erc20TokenMetadataDto = {
  address: string
  decimals: number
  logoUri: string
  name: string
  symbol: string
  /** Whether the Transaction Service lists the token in one of its imported token lists */
  trusted: boolean
  type: 'ERC20'
}
export type SpendingLimitAllowanceDto = {
  /** The token the limit applies to; zero address for native */
  tokenAddress: string
  /** Metadata of `tokenAddress`; null when it could not be resolved */
  tokenMetadata:
    | (
        | ({
            type: 'NATIVE_TOKEN'
          } & NativeTokenMetadataDto)
        | ({
            type: 'ERC20'
          } & Erc20TokenMetadataDto)
      )
    | null
  /** Per-window ceiling, in base units */
  amount: string
  /** Spent in the current window, in base units */
  spent: string
  /** Window length in minutes; 0 never resets */
  resetPeriodMinutes: number
  /** Minutes since the epoch of the next reset, the unit the module counts windows in; null when it never resets */
  resetsAtMinute: number | null
  /** False when the reset boundary could not be recovered exactly, so `resetsAtMinute` may be up to one period out. `amount` is unaffected. */
  resetBoundaryIsExact: boolean
  /** False when the spender's delegate registration was removed: nothing is spendable now, but the allowance returns to effect if the delegate is re-added */
  isDelegateActive: boolean
  /** Unix seconds this allowance was (re-)established */
  createdAt: number
  /** Unix seconds of the last event that changed this allowance */
  updatedAt: number
}
export type SpendingLimitSpenderDto = {
  /** Name resolved by the client, never carried here */
  spender: string
  /** False when the spender is deregistered: nothing is spendable now, but the allowances survive and return if it is re-added */
  isActive: boolean
  allowances: SpendingLimitAllowanceDto[]
}
export type SpendingLimitPolicyDataDto = {
  /** The allowance module holding this state */
  module: string
  spenders: SpendingLimitSpenderDto[]
}
export type ProposerGrantDto = {
  /** The owner that granted the proposer */
  delegator: string
  /** The label this owner gave the proposer; empty when unlabelled */
  label: string
}
export type ProposerDto = {
  /** The address allowed to propose transactions */
  proposer: string
  /** The owners that granted it, each with the label they gave. The label is stored per grant, so two owners can label the same proposer differently */
  delegatedBy: ProposerGrantDto[]
}
export type ProposerPolicyDataDto = {
  proposers: ProposerDto[]
}
export type Erc20TransferRecipientDto = {
  /** An address the Safe can send this token to */
  account: string
  permission: 'ONCE' | 'ALWAYS'
}
export type Erc20TransferPolicyDataDto = {
  /** The ERC20 token the allowlist applies to */
  tokenAddress: string
  /** Metadata of `tokenAddress`; null when it could not be resolved */
  tokenMetadata:
    | (
        | ({
            type: 'NATIVE_TOKEN'
          } & NativeTokenMetadataDto)
        | ({
            type: 'ERC20'
          } & Erc20TokenMetadataDto)
      )
    | null
  /** The recipients of the token transfers the policy permits */
  recipients: Erc20TransferRecipientDto[]
}
export type CosignerPolicyDataDto = {
  /** The cosigner the policy enforces. */
  cosignerAddress: string
}
export type StatelessPolicyDataDto = {}
export type SafeRefDto = {
  chainId: string
  address: string
}
export type ActivePolicyDto = {
  type:
    | 'spending-limit'
    | 'recovery'
    | 'proposer'
    | 'erc20-transfer'
    | 'cosigner'
    | 'allow'
    | 'native-transfer'
    | 'deny'
    | 'multisend'
  enforcement:
    | ({
        via: 'module'
      } & ModuleEnforcementDto)
    | ({
        via: 'guard'
      } & GuardEnforcementDto)
    | ({
        via: 'offchain'
      } & OffChainEnforcementDto)
  /** False when the policy is configured but not enforced */
  enabled: boolean
  data:
    | SpendingLimitPolicyDataDto
    | ProposerPolicyDataDto
    | Erc20TransferPolicyDataDto
    | CosignerPolicyDataDto
    | StatelessPolicyDataDto
  /** The Safe the policy is in effect on */
  safe: SafeRefDto
}
export type EnableModuleChangeDto = {
  kind: 'enable-module'
}
export type AddDelegateChangeDto = {
  kind: 'add-delegate'
  /** The address being added as a delegate in AllowanceModule contract */
  delegate: string
}
export type RemoveDelegateChangeDto = {
  kind: 'remove-delegate'
  /** The delegate being removed */
  delegate: string
  /** Whether the delegate's allowances are deleted along with it */
  removeAllowances: boolean
}
export type SetAllowanceChangeDto = {
  kind: 'set-allowance'
  delegate: string
  /** The token the limit applies to; zero address for native */
  token: string
  /** Metadata of `token`; null when it could not be resolved */
  tokenMetadata:
    | (
        | ({
            type: 'NATIVE_TOKEN'
          } & NativeTokenMetadataDto)
        | ({
            type: 'ERC20'
          } & Erc20TokenMetadataDto)
      )
    | null
  /** Per-window ceiling, in base units */
  amount: string
  /** Window length in minutes; 0 never resets */
  resetPeriodMinutes: number
}
export type ResetAllowanceChangeDto = {
  kind: 'reset-allowance'
  delegate: string
  token: string
  /** Metadata of `token`; null when it could not be resolved */
  tokenMetadata:
    | (
        | ({
            type: 'NATIVE_TOKEN'
          } & NativeTokenMetadataDto)
        | ({
            type: 'ERC20'
          } & Erc20TokenMetadataDto)
      )
    | null
}
export type DeleteAllowanceChangeDto = {
  kind: 'delete-allowance'
  delegate: string
  token: string
  /** Metadata of `token`; null when it could not be resolved */
  tokenMetadata:
    | (
        | ({
            type: 'NATIVE_TOKEN'
          } & NativeTokenMetadataDto)
        | ({
            type: 'ERC20'
          } & Erc20TokenMetadataDto)
      )
    | null
}
export type PendingSpendingLimitDataDto = {
  /** The AllowanceModule deployment holding this state */
  module: string
  /** The AllowanceModule calls this transaction decodes to */
  changes: (
    | ({
        kind: 'enable-module'
      } & EnableModuleChangeDto)
    | ({
        kind: 'add-delegate'
      } & AddDelegateChangeDto)
    | ({
        kind: 'remove-delegate'
      } & RemoveDelegateChangeDto)
    | ({
        kind: 'set-allowance'
      } & SetAllowanceChangeDto)
    | ({
        kind: 'reset-allowance'
      } & ResetAllowanceChangeDto)
    | ({
        kind: 'delete-allowance'
      } & DeleteAllowanceChangeDto)
  )[]
}
export type PendingPolicyDto = {
  kind: 'queued-transaction'
  type: 'spending-limit'
  enforcement: ModuleEnforcementDto
  /** The queued transaction this change was found in */
  safeTxHash: string
  nonce: number
  confirmations: number
  confirmationsRequired: number
  /** Unix seconds the transaction was proposed at */
  proposedAt: number
  /** The owner or delegate who proposed the transaction, if known */
  proposer: string | null
  data: PendingSpendingLimitDataDto
  /** The Safe the change is queued on */
  safe: SafeRefDto
}
export type SetGuardChangeDto = {
  kind: 'set-guard'
  /** The transaction guard before this call; null for none */
  from: string | null
  /** The transaction guard after this call; null removes it */
  to: string | null
}
export type SetModuleGuardChangeDto = {
  kind: 'set-module-guard'
  /** The module guard before this call; null for none */
  from: string | null
  /** The module guard after this call; null removes it */
  to: string | null
}
export type PendingTransactionDto = {
  safeTxHash: string
  nonce: number
  confirmations: number
  confirmationsRequired: number
  /** Unix seconds the transaction was proposed at */
  proposedAt: number
  /** The owner or delegate who proposed the transaction, if known */
  proposer: string | null
}
export type PendingGuardInstallationDto = {
  kind: 'guard-installation'
  status: 'in-signing' | 'ready'
  /** The Safe the transaction is queued on */
  safe: SafeRefDto
  /** The guard installation calls of the transaction, in calldata order */
  changes: (
    | ({
        kind: 'set-guard'
      } & SetGuardChangeDto)
    | ({
        kind: 'set-module-guard'
      } & SetModuleGuardChangeDto)
  )[]
  transaction: PendingTransactionDto
}
export type PendingPolicyConfigurationDto = {
  /** Contract the guarded call targets */
  target: string
  /** 4-byte function selector */
  selector: string
  /** 0 = CALL, 1 = DELEGATECALL */
  operation: 0 | 1
  /** Policy contract to bind. The zero address removes the policy of this access. */
  policy: string
  /** Policy payload, abi-encoded as passed to the guard. At most 64 KiB (65,536 bytes). */
  data: string
  /** Metadata of `target` for an ERC20 transfer allowlist; null for any other configuration, or when the token could not be resolved */
  tokenMetadata:
    | (
        | ({
            type: 'NATIVE_TOKEN'
          } & NativeTokenMetadataDto)
        | ({
            type: 'ERC20'
          } & Erc20TokenMetadataDto)
      )
    | null
}
export type PendingImmediateGuardPoliciesDto = {
  kind: 'immediate-guard-policies'
  status: 'in-signing' | 'ready'
  /** The Safe the transaction is queued on */
  safe: SafeRefDto
  /** The SafePolicyGuard the policies are bound on */
  guard: string
  /** The configurations configureImmediately binds */
  configurations: PendingPolicyConfigurationDto[]
  transaction: PendingTransactionDto
}
export type PendingDelayedGuardPoliciesDto = {
  kind: 'delayed-guard-policies'
  /** draft: stored in CGW, no transaction in signing yet. configuration-in-signing: requestConfiguration is queued. pending-application: requested, waiting for or past readyAt. application-in-signing: applyConfiguration is queued and collecting signatures. application-ready: applyConfiguration is signed and can execute. expired: the application window has closed. */
  status:
    | 'draft'
    | 'configuration-in-signing'
    | 'pending-application'
    | 'application-in-signing'
    | 'application-ready'
    | 'expired'
  /** The Safe the configuration belongs to */
  safe: SafeRefDto
  /** The SafePolicyGuard of the root; null for a draft */
  guard: string | null
  /** keccak256(abi.encode(Configuration[])) */
  root: string
  /** The configurations behind the root; null when CGW does not know them */
  configurations: PendingPolicyConfigurationDto[] | null
  /** Unix seconds of the block requestConfiguration executed in; null until the root is requested on-chain, or when the request was not indexed */
  requestedAt: number | null
  /** Unix seconds applyConfiguration is valid from; null until the root is requested on-chain */
  readyAt: number | null
  /** Unix seconds the application window closes; null until the root is requested on-chain */
  expiresAt: number | null
  /** The queued request or apply transaction, if any */
  transaction: PendingTransactionDto | null
  /** Unix seconds the change was first seen: when CGW stored its configurations, else when its queued transaction was proposed. Null for a root requested outside the wallet. */
  createdAt: number | null
}
export type PendingGuardPoliciesCancellationDto = {
  kind: 'guard-policies-cancellation'
  /** in-signing: invalidateRoot is queued and collecting signatures. ready: invalidateRoot is signed and can execute; no delay applies. */
  status: 'in-signing' | 'ready'
  /** The Safe the transaction is queued on */
  safe: SafeRefDto
  /** The SafePolicyGuard of the root */
  guard: string
  /** The root being cancelled. The change it stops is the delayed-guard-policies item with the same guard and root; compare the nonces of both transactions to tell which can execute. */
  root: string
  /** The queued cancel transaction. One cancel can cover several roots, so items can share it. */
  transaction: PendingTransactionDto
}
export type ReportSummaryDto = {
  /** YYYY-MM, or `now` */
  period: string
  /** Last day of the month; null for `now` */
  periodEnd: string | null
  state: 'in_progress' | 'complete' | 'incomplete'
  /** Currency of every value of the period */
  fiatCode: string
  /** Sum of the fetched Safes; null while in progress */
  total: string | null
  /** Number of Safes in the period */
  safeCount: number
  /** Start of the capture, or the time of the live fetch */
  capturedAt: string
  closedAt: string | null
  /** The period the change is against */
  previousPeriod: string | null
  /** Change against the period before. Null unless both periods are complete and in the same currency */
  change: string | null
}
export type ReportsDto = {
  /** The live balances */
  now: ReportSummaryDto
  /** The newest month ends, newest first */
  periods: ReportSummaryDto[]
}
export type SafeBreakdownDto = {
  chainId: string
  address: string
  /** Name in the Workspace address book */
  name: string | null
  /** `removed` for a Safe of the period before that is not in this one */
  status: 'pending' | 'ok' | 'unavailable' | 'removed'
  /** `tx_service` values tokens only, without positions */
  source: ('zerion' | 'tx_service') | null
  fetchedAt: string | null
  /** A decimal string */
  total: string | null
  /** Change against the period before. Null unless both periods are complete and in the same currency */
  change: string | null
}
export type NetworkBreakdownDto = {
  chainId: string
  /** A decimal string */
  total: string
  /** Change against the period before. Null unless both periods are complete and in the same currency */
  change: string | null
}
export type AssetBreakdownDto = {
  /** The ID of the asset on every network, such as `eth` for ether, else `{chainId}:{tokenAddress}` or `{chainId}:native` */
  assetId: string
  symbol: string
  name: string
  /** `wallet` for a token, else the position type */
  type: string
  protocol: string | null
  chainIds: string[]
  /** Negative for debt */
  quantity: string
  /** Negative for debt; null when no holding has a price */
  value: string | null
  /** Change against the period before. Null unless both periods are complete and in the same currency */
  quantityChange: string | null
  /** Change against the period before. Null unless both periods are complete and in the same currency */
  valueChange: string | null
}
export type ReportDto = {
  /** YYYY-MM, or `now` */
  period: string
  /** Last day of the month; null for `now` */
  periodEnd: string | null
  state: 'in_progress' | 'complete' | 'incomplete'
  /** Currency of every value of the period */
  fiatCode: string
  /** Sum of the fetched Safes; null while in progress */
  total: string | null
  /** Number of Safes in the period */
  safeCount: number
  /** Start of the capture, or the time of the live fetch */
  capturedAt: string
  closedAt: string | null
  /** The period the change is against */
  previousPeriod: string | null
  /** Change against the period before. Null unless both periods are complete and in the same currency */
  change: string | null
  /** Whether both periods are complete and in the same currency; the changes are null otherwise */
  comparable: boolean
  bySafe: SafeBreakdownDto[]
  byNetwork: NetworkBreakdownDto[]
  byAsset: AssetBreakdownDto[]
}
export type HoldingDto = {
  chainId: string
  /** Null for the native token */
  tokenAddress: string | null
  /** The ID of the asset on every network; null when the Transaction Service valued the Safe */
  fungibleId: string | null
  type: string
  protocol: string | null
  symbol: string
  name: string
  /** Negative for debt */
  quantity: string
  /** Unit price; null when the source gives none, as for every DeFi position, whose value is still set */
  price: string | null
  /** Negative for debt */
  value: string | null
}
export type StatementSafeDto = {
  chainId: string
  address: string
  /** Name in the Workspace address book */
  name: string | null
  /** `removed` for a Safe of the period before that is not in this one */
  status: 'pending' | 'ok' | 'unavailable' | 'removed'
  /** `tx_service` values tokens only, without positions */
  source: ('zerion' | 'tx_service') | null
  fetchedAt: string | null
  /** A decimal string */
  total: string | null
  /** Empty when the Safe was not fetched */
  holdings: HoldingDto[]
}
export type ReportStatementDto = {
  /** YYYY-MM, or `now` */
  period: string
  /** Last day of the month; null for `now` */
  periodEnd: string | null
  state: 'in_progress' | 'complete' | 'incomplete'
  /** Currency of every value of the period */
  fiatCode: string
  /** Sum of the fetched Safes; null while in progress */
  total: string | null
  /** Number of Safes in the period */
  safeCount: number
  /** Start of the capture, or the time of the live fetch */
  capturedAt: string
  closedAt: string | null
  safes: StatementSafeDto[]
}
export const {
  useAddressBooksGetAddressBookItemsV1Query,
  useLazyAddressBooksGetAddressBookItemsV1Query,
  useAddressBooksUpsertAddressBookItemsV1Mutation,
  useAddressBooksSetContactTagsV1Mutation,
  useAddressBooksCreateTagV1Mutation,
  useAddressBooksRenameTagV1Mutation,
  useAddressBooksDeleteTagV1Mutation,
  useAddressBooksDeleteByAddressV1Mutation,
  useAddressBookRequestsGetPendingRequestsV1Query,
  useLazyAddressBookRequestsGetPendingRequestsV1Query,
  useAddressBookRequestsCreateRequestV1Mutation,
  useAddressBookRequestsApproveRequestV1Mutation,
  useAddressBookRequestsRejectRequestV1Mutation,
  useSpacesCreateV1Mutation,
  useSpacesGetV1Query,
  useLazySpacesGetV1Query,
  useSpacesCreateSetupV1Mutation,
  useSpacesGetSetupV1Query,
  useLazySpacesGetSetupV1Query,
  useSpacesUpdateSetupV1Mutation,
  useSpacesGetOneV1Query,
  useLazySpacesGetOneV1Query,
  useSpacesUpdateV1Mutation,
  useSpacesDeleteV1Mutation,
  useSpaceAuditGetAuditLogV1Query,
  useLazySpaceAuditGetAuditLogV1Query,
  useSpaceAuditGetAuditLogActorsV1Query,
  useLazySpaceAuditGetAuditLogActorsV1Query,
  useSpaceSafesCreateV1Mutation,
  useSpaceSafesGetV1Query,
  useLazySpaceSafesGetV1Query,
  useSpaceSafesDeleteV1Mutation,
  useSpaceSafesGetAllV1Query,
  useLazySpaceSafesGetAllV1Query,
  useSpaceSettingsGetV1Query,
  useLazySpaceSettingsGetV1Query,
  useSpaceSettingsUpdateV1Mutation,
  useMembersInviteUserV1Mutation,
  useMembersAcceptInviteV1Mutation,
  useMembersDeclineInviteV1Mutation,
  useMembersRenewInviteV1Mutation,
  useMembersGetUsersV1Query,
  useLazyMembersGetUsersV1Query,
  useMembersSelfRemoveV1Mutation,
  useMembersGetMembershipV1Query,
  useLazyMembersGetMembershipV1Query,
  useMembersUpdateRoleV1Mutation,
  useMembersUpdateAliasV1Mutation,
  useMembersRemoveUserV1Mutation,
  useSpaceCounterfactualSafesGetV1Query,
  useLazySpaceCounterfactualSafesGetV1Query,
  useSpaceTransactionsGetTransactionQueueV1Query,
  useLazySpaceTransactionsGetTransactionQueueV1Query,
  useSpaceTransactionsProposeTransactionV1Mutation,
  useSpaceTransactionsGetNotesV1Query,
  useLazySpaceTransactionsGetNotesV1Query,
  useSpaceTransactionsDeleteNoteV1Mutation,
  usePoliciesCreateConfigurationRequestV1Mutation,
  usePoliciesGetConfigurationRequestV1Query,
  useLazyPoliciesGetConfigurationRequestV1Query,
  usePoliciesDeleteConfigurationRequestV1Mutation,
  useSpacePoliciesGetActivePoliciesV1Query,
  useLazySpacePoliciesGetActivePoliciesV1Query,
  useSpacePoliciesGetPendingPoliciesV1Query,
  useLazySpacePoliciesGetPendingPoliciesV1Query,
  useReportsGetReportsV1Query,
  useLazyReportsGetReportsV1Query,
  useReportsGetReportV1Query,
  useLazyReportsGetReportV1Query,
  useReportsGetStatementV1Query,
  useLazyReportsGetStatementV1Query,
} = injectedRtkApi
