import type { listenerMiddlewareInstance } from '@/store/index'
import { cgwApi as spacesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { cgwApi as usersApi } from '@safe-global/store/gateway/AUTO_GENERATED/users'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { sameTagName } from '@safe-global/utils/validation/tags'
import { createdSpaceIdOf } from '../../components/WorkspaceWizard/createdSpaceId'

type TagChangeLocation = 'row_menu' | 'add_contact' | 'edit_contact'

const countNotIn = (names: string[], others: string[]) =>
  names.filter((name) => !others.some((other) => sameTagName(name, other))).length

/** Tags added to and removed from a contact. */
export const countTagChanges = (oldNames: string[], newNames: string[]) => ({
  [MixpanelEventParams.TAGS_ADDED]: countNotIn(newNames, oldNames),
  [MixpanelEventParams.TAGS_REMOVED]: countNotIn(oldNames, newNames),
})

export const workspaceTrackingListener = (listenerMiddleware: typeof listenerMiddlewareInstance) => {
  const endpoints = spacesApi?.endpoints
  // Tests that mock the spaces module leave no endpoint to watch.
  if (!endpoints) {
    return
  }
  const { startListening } = listenerMiddleware
  // RootState types the shared gateway reducer without the users and spaces tags; the cache entries are the same.
  const currentUserId = (state: unknown) => {
    const select = usersApi.endpoints.usersGetWithWalletsV1.select()
    return select(state as Parameters<typeof select>[0]).data?.id
  }

  const trackWorkspaceCreated = (spaceId: string) =>
    trackEvent({ ...SPACE_EVENTS.WORKSPACE_CREATED, label: spaceId }, { workspace_id: spaceId })

  startListening({
    matcher: endpoints.spacesCreateV1.matchFulfilled,
    effect: ({ payload }) => trackWorkspaceCreated(payload.uuid),
  })

  // The onboarding wizard creates through the setup endpoint; replacing a setup later creates nothing.
  startListening({
    matcher: endpoints.spacesCreateSetupV1.matchFulfilled,
    effect: ({ payload }) => trackWorkspaceCreated(payload.spaceId),
  })

  // The CGW creates the Workspace before starting its checkout, so a failed checkout still leaves one.
  startListening({
    matcher: endpoints.spacesCreateSetupV1.matchRejected,
    effect: ({ payload }) => {
      const spaceId = payload && createdSpaceIdOf(payload)
      if (spaceId) {
        trackWorkspaceCreated(spaceId)
      }
    },
  })

  startListening({
    matcher: endpoints.spacesDeleteV1.matchFulfilled,
    effect: () => trackEvent({ ...SPACE_EVENTS.DELETE_SPACE }),
  })

  startListening({
    matcher: endpoints.membersSelfRemoveV1.matchFulfilled,
    effect: () => trackEvent({ ...SPACE_EVENTS.LEAVE_SPACE }),
  })

  startListening({
    matcher: endpoints.membersInviteUserV1.matchFulfilled,
    effect: ({ payload, meta }) => {
      const { spaceId, inviteUsersDto } = meta.arg.originalArgs
      payload.forEach((invitation) => {
        trackEvent(
          { ...SPACE_EVENTS.WORKSPACE_MEMBER_INVITE_SENT, label: spaceId },
          {
            workspace_id: spaceId,
            user_id: invitation.userId,
            role: invitation.role.toLowerCase(),
            batch_size: inviteUsersDto.users.length,
          },
        )
      })
    },
  })

  startListening({
    matcher: endpoints.membersRemoveUserV1.matchFulfilled,
    effect: ({ meta }, { getState }) => {
      const { spaceId } = meta.arg.originalArgs
      const select = endpoints.membersGetMembershipV1.select({ spaceId })
      const remover = select(getState() as unknown as Parameters<typeof select>[0]).data
      trackEvent(
        { ...SPACE_EVENTS.WORKSPACE_MEMBER_REMOVED, label: spaceId },
        { workspace_id: spaceId, removed_by_role: remover?.role.toLowerCase() },
      )
    },
  })

  startListening({
    matcher: endpoints.membersAcceptInviteV1.matchFulfilled,
    effect: ({ meta }, { getState }) => {
      const { spaceId } = meta.arg.originalArgs
      trackEvent(
        { ...SPACE_EVENTS.WORKSPACE_MEMBER_INVITE_ACCEPTED, label: spaceId },
        { workspace_id: spaceId, user_id: currentUserId(getState()) },
      )
    },
  })

  startListening({
    matcher: endpoints.membersUpdateAliasV1.matchFulfilled,
    effect: ({ meta }, { getState }) => {
      const { spaceId } = meta.arg.originalArgs
      trackEvent(
        { ...SPACE_EVENTS.WORKSPACE_MEMBER_NAME_CHANGED, label: spaceId },
        { workspace_id: spaceId, user_id: currentUserId(getState()) },
      )
    },
  })

  startListening({
    matcher: endpoints.membersUpdateRoleV1.matchFulfilled,
    effect: ({ meta }, { getOriginalState }) => {
      const { spaceId, userId, updateRoleDto } = meta.arg.originalArgs
      const select = endpoints.membersGetUsersV1.select({ spaceId })
      // The member list is refetched after the update, so read the role from before it.
      const members = select(getOriginalState() as unknown as Parameters<typeof select>[0]).data?.members
      const fromRole = members?.find((member) => member.user.id === userId)?.role
      trackEvent(
        { ...SPACE_EVENTS.WORKSPACE_MEMBER_ROLE_CHANGED, label: spaceId },
        {
          workspace_id: spaceId,
          target_user_id: userId,
          from_role: fromRole?.toLowerCase(),
          to_role: updateRoleDto.role.toLowerCase(),
        },
      )
    },
  })

  startListening({
    matcher: endpoints.spaceSafesCreateV1.matchFulfilled,
    effect: ({ meta }) => {
      const { spaceId, createSpaceSafesDto } = meta.arg.originalArgs
      createSpaceSafesDto.safes.forEach(({ chainId, address }) => {
        trackEvent(
          { ...SPACE_EVENTS.WORKSPACE_SAFE_LINKED, label: spaceId },
          { workspace_id: spaceId, safe_address: address, chain_id: chainId },
        )
      })
    },
  })

  startListening({
    matcher: endpoints.spaceSafesDeleteV1.matchFulfilled,
    effect: ({ meta }) => {
      const { spaceId, deleteSpaceSafesDto } = meta.arg.originalArgs
      deleteSpaceSafesDto.safes.forEach(({ chainId, address }) => {
        trackEvent(
          { ...SPACE_EVENTS.WORKSPACE_SAFE_UNLINKED, label: spaceId },
          { workspace_id: spaceId, safe_address: address, chain_id: chainId },
        )
      })
    },
  })

  // The address book and membership are refetched after a tag change, so read them from before it.
  const addressBookBefore = (state: unknown, spaceId: string) => {
    const select = endpoints.addressBooksGetAddressBookItemsV1.select({ spaceId })
    return select(state as Parameters<typeof select>[0]).data
  }
  const memberRole = (state: unknown, spaceId: string) => {
    const select = endpoints.membersGetMembershipV1.select({ spaceId })
    return select(state as Parameters<typeof select>[0]).data?.role
  }

  const trackContactTags = (
    state: unknown,
    spaceId: string,
    items: Array<{ address: string; tags?: string[] }>,
    locationOf: (isNewContact: boolean) => TagChangeLocation,
  ) => {
    const book = addressBookBefore(state, spaceId)
    const workspaceTags = book?.tags ?? []
    items.forEach(({ address, tags }) => {
      if (!tags) {
        return
      }
      const contact = book?.data.find((item) => sameAddress(item.address, address))
      const oldNames = workspaceTags.filter((tag) => contact?.tagIds.includes(tag.id)).map((tag) => tag.name)
      trackEvent(SPACE_EVENTS.CONTACT_TAGS_UPDATED, {
        [MixpanelEventParams.LOCATION]: locationOf(!contact),
        ...countTagChanges(oldNames, tags),
        [MixpanelEventParams.MEMBER_ROLE]: memberRole(state, spaceId),
      })
    })
  }

  startListening({
    matcher: endpoints.addressBooksSetContactTagsV1.matchFulfilled,
    effect: ({ meta }, { getOriginalState }) => {
      const { spaceId, setContactTagsDto } = meta.arg.originalArgs
      trackContactTags(getOriginalState(), spaceId, setContactTagsDto.items, () => 'row_menu')
    },
  })

  // Only the Add and Edit contact dialogs send tags; imports and Safe names leave them out.
  startListening({
    matcher: endpoints.addressBooksUpsertAddressBookItemsV1.matchFulfilled,
    effect: ({ meta }, { getOriginalState }) => {
      const { spaceId, upsertAddressBookItemsDto } = meta.arg.originalArgs
      trackContactTags(getOriginalState(), spaceId, upsertAddressBookItemsDto.items, (isNewContact) =>
        isNewContact ? 'add_contact' : 'edit_contact',
      )
    },
  })

  startListening({
    matcher: endpoints.addressBooksCreateTagV1.matchFulfilled,
    effect: ({ meta }, { getOriginalState }) => {
      const { spaceId } = meta.arg.originalArgs
      trackEvent(SPACE_EVENTS.TAG_CREATED, {
        [MixpanelEventParams.MEMBER_ROLE]: memberRole(getOriginalState(), spaceId),
      })
    },
  })

  startListening({
    matcher: endpoints.addressBooksRenameTagV1.matchFulfilled,
    effect: ({ payload, meta }, { getOriginalState }) => {
      const { spaceId, tagId } = meta.arg.originalArgs
      trackEvent(SPACE_EVENTS.TAG_RENAMED, {
        // A merge folds the renamed tag into the existing one, so its id is gone.
        [MixpanelEventParams.MERGED]: !payload.tags.some((tag) => tag.id === tagId),
        [MixpanelEventParams.MEMBER_ROLE]: memberRole(getOriginalState(), spaceId),
      })
    },
  })

  startListening({
    matcher: endpoints.addressBooksDeleteTagV1.matchFulfilled,
    effect: ({ meta }, { getOriginalState }) => {
      const { spaceId, tagId } = meta.arg.originalArgs
      const state = getOriginalState()
      const tag = addressBookBefore(state, spaceId)?.tags.find((candidate) => candidate.id === tagId)
      trackEvent(SPACE_EVENTS.TAG_DELETED, {
        [MixpanelEventParams.CONTACT_COUNT]: tag?.contactCount,
        [MixpanelEventParams.MEMBER_ROLE]: memberRole(state, spaceId),
      })
    },
  })

  startListening({
    matcher: endpoints.addressBookRequestsApproveRequestV1.matchFulfilled,
    effect: () => trackEvent(SPACE_EVENTS.ADDRESS_REQUEST_APPROVED),
  })

  startListening({
    matcher: endpoints.addressBookRequestsRejectRequestV1.matchFulfilled,
    effect: () => trackEvent(SPACE_EVENTS.ADDRESS_REQUEST_REJECTED),
  })
}
