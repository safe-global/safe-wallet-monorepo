import Link from 'next/link'
import { EllipsisVertical } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import type { GetSpaceResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import InitialsAvatar from '@/components/common/InitialsAvatar'
import { Separator } from '@safe-global/views/components/ui/separator'
import { AppRoutes } from '@/config/routes'
import Track from '@/components/common/Track'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { SpaceSummary } from '@safe-global/views/features/spaces/components/SpaceCard'
import SpaceContextMenu from '../SpaceCard/SpaceContextMenu'
import { AdminOnlyWorkspaceTooltip } from '@safe-global/views/features/spaces/components/AdminOnlyWorkspaceTooltip/AdminOnlyWorkspaceTooltip'
import { isUserActiveAdmin } from '../../utils'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import { skipToken } from '@reduxjs/toolkit/query'
import { useEntitlementsGetAllEntitlementsV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/entitlements'
import { useBillingSpaceId } from '../../hooks/billing/useBillingSpaceId'
import { SPACE_REFRESH_OPTIONS } from '../../hooks/refreshOptions'

const MEMBER_NO_EDIT_MESSAGE = 'You need admin access to edit.'

/**
 * A single workspace row in the welcome "Workspaces" list, showing the
 * workspace name and its member/account counts. Clicking the row navigates
 * into the workspace; admins get a context menu to rename/remove it, while
 * members see a disabled menu with a tooltip explaining they lack access.
 */
const SpaceRow = ({
  space,
  currentUserId,
  showDivider = false,
}: {
  space: GetSpaceResponse
  currentUserId?: number
  showDivider?: boolean
}) => {
  const isAdmin = isUserActiveAdmin(space.members, currentUserId)
  const billingSpaceId = useBillingSpaceId(space.uuid)
  // All rows share the one cached request of all Workspaces' entitlements
  const { plan, hasEntitlements } = useEntitlementsGetAllEntitlementsV1Query(billingSpaceId ? undefined : skipToken, {
    ...SPACE_REFRESH_OPTIONS,
    selectFromResult: ({ currentData }) => ({
      plan: currentData?.[space.uuid]?.plan,
      hasEntitlements: currentData !== undefined,
    }),
  })
  // Without Safe Pro, or until the plans load, "no plan" is unknown rather than an unfinished setup.
  const isSetupPending = hasEntitlements && !plan && space.setupStatus === 'pending'
  const badgeLabel = plan?.status === 'trialing' ? 'Free access' : (plan?.name ?? undefined)

  return (
    <>
      <div
        data-testid="space-row"
        className="relative isolate before:absolute before:-inset-x-3 before:inset-y-1 before:-z-10 before:rounded-md hover:before:bg-muted"
      >
        <Track
          {...SPACE_EVENTS.WORKSPACE_SWITCHED}
          label={space.uuid}
          mixpanelParams={{
            from_workspace_id: undefined,
            to_workspace_id: space.uuid,
            source: 'space_selector',
            safe_count: space.safeCount,
          }}
        >
          <Link
            href={{ pathname: AppRoutes.spaces.index, query: { spaceId: space.uuid } }}
            className="flex items-center gap-3 py-3 pr-10"
          >
            <InitialsAvatar name={space.name} size="medium" rounded />
            <div className="min-w-0 flex-1">
              <SpaceSummary
                name={space.name}
                numberOfAccounts={space.safeCount}
                numberOfMembers={space.memberCount}
                isCompact
              />
            </div>
            {plan && (
              <Badge variant="subtle" size="status" shape="status" data-testid="space-row-pro-badge">
                <span className="block h-4 w-6">
                  <ProChip className="size-full" />
                </span>
                {badgeLabel && `· ${badgeLabel}`}
              </Badge>
            )}
            {isSetupPending && (
              <Badge variant="subtle" size="status" shape="status" data-testid="space-row-setup-badge">
                Setup not finished
              </Badge>
            )}
          </Link>
        </Track>

        <div className="absolute right-0 top-1/2 -translate-y-1/2">
          <AdminOnlyWorkspaceTooltip isAdmin={isAdmin} side="left" message={MEMBER_NO_EDIT_MESSAGE}>
            {isAdmin ? (
              <SpaceContextMenu space={space} />
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                data-testid="space-row-locked-actions"
                disabled
                aria-label={MEMBER_NO_EDIT_MESSAGE}
              >
                <EllipsisVertical className="text-muted-foreground" />
              </Button>
            )}
          </AdminOnlyWorkspaceTooltip>
        </div>
      </div>
      {showDivider && <Separator />}
    </>
  )
}

export default SpaceRow
