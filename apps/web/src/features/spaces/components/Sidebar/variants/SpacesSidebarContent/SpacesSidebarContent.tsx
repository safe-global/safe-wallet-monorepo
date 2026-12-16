import { type ReactElement, type ReactNode, useMemo } from 'react'
import { TrendingUp } from 'lucide-react'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { useIsActiveMember } from '../../../../public/hooks/useSpaceMembers'
import { spacesMainNavigation, spacesSetupGroup } from '../../config'
import { useResolvedSidebarNav } from '../../hooks/useResolvedSidebarNav'
import type {
  ResolvedSidebarNavItem,
  SidebarItemConfig,
  SidebarVariantContentProps,
} from '@safe-global/views/features/spaces/components/Sidebar/types'
import { SpacesSidebarVariant } from '../SpacesSidebarVariant/SpacesSidebarVariant'
import { useHasFeature } from '@/hooks/useChains'
import { useIsSafeProEnabled } from '@/hooks/useIsSafeProEnabled'
import { useIsSafeProAnnouncementEnabled } from '@/features/safe-pro-announcement/public/hooks/useIsSafeProAnnouncementEnabled'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { AppRoutes } from '@/config/routes'
import { useDefiV1 } from '@/features/earn/public/hooks/useDefiV1'

const TREASURY: SidebarItemConfig = { icon: TrendingUp, label: 'Treasury', href: '/spaces/treasury' }

type PrototypeOverrides = {
  header?: ReactNode
  getLink: (item: SidebarItemConfig) => ResolvedSidebarNavItem['link']
  isItemActive?: (item: SidebarItemConfig, pathname: string) => boolean
}

export const SpacesSidebarContent = ({
  selectedSpace,
  spaces,
  spaceInitial,
  isLoading = false,
  prototype,
}: SidebarVariantContentProps & { prototype?: PrototypeOverrides }): ReactElement => {
  const spaceId = useCurrentSpaceId()
  const isActiveMember = useIsActiveMember(selectedSpace?.uuid)
  const isSecurityHubEnabled = useHasFeature(FEATURES.SECURITY_HUB)
  const isAuditLogEnabled = useHasFeature(FEATURES.SPACE_AUDIT_LOG)
  const isTransactionsEnabled = useHasFeature(FEATURES.SPACE_TRANSACTIONS)
  const isAssetsEnabled = useHasFeature(FEATURES.SPACE_ASSETS)
  const isPoliciesEnabled = useHasFeature(FEATURES.POLICIES)
  const isReportsEnabled = useHasFeature(FEATURES.WORKSPACE_REPORTS)
  const isAnnounced = useIsSafeProAnnouncementEnabled()
  const isSafePro = useIsSafeProEnabled()
  const defiV1 = useDefiV1()
  const isOnTreasury = defiV1?.scope === 'workspace'

  const getLink = (item: SidebarItemConfig) => ({
    pathname: item.href,
    query: { spaceId },
  })

  const isItemDisabled = (item: SidebarItemConfig) => !!item.activeMemberOnly && !isActiveMember

  // Match the item when the URL is the item's href or one of its sub-routes
  // (e.g. /spaces/settings/general should highlight the Settings nav item).
  // The spaces index (/spaces) is exact-match only — otherwise every space
  // sub-route would also highlight Home.
  const isItemActive = (item: SidebarItemConfig, pathname: string) => {
    if (item.href === TREASURY.href) return isOnTreasury
    if (item.href === AppRoutes.spaces.index) return pathname === item.href && !isOnTreasury
    return pathname === item.href || pathname.startsWith(`${item.href}/`)
  }

  // Drop flag-gated entries when their chain feature flag is explicitly off. `undefined` means
  // the chain config is still loading — keep the item to avoid flicker. Plans and Assets are the inverse: they show
  // only once their flag is known to be on, so a slow chain config can't flash them in and out.
  const gatedOffHrefs = useMemo(
    () =>
      new Set(
        (
          [
            [AppRoutes.spaces.security, isSecurityHubEnabled],
            [AppRoutes.spaces.activity, isAuditLogEnabled],
            [AppRoutes.spaces.transactions, isTransactionsEnabled],
            [AppRoutes.spaces.assets, isAssetsEnabled === true],
            [AppRoutes.spaces.policies, isPoliciesEnabled],
            [AppRoutes.spaces.reports, isReportsEnabled],
            [AppRoutes.spaces.plans, isAnnounced || isSafePro],
          ] as const
        )
          .filter(([, isEnabled]) => isEnabled === false)
          .map(([href]) => href),
      ),
    [
      isSecurityHubEnabled,
      isAuditLogEnabled,
      isTransactionsEnabled,
      isAssetsEnabled,
      isPoliciesEnabled,
      isReportsEnabled,
      isAnnounced,
      isSafePro,
    ],
  )

  const filteredSetupGroup = useMemo(
    () => ({
      ...spacesSetupGroup,
      items: spacesSetupGroup.items.filter((i) => !gatedOffHrefs.has(i.href)),
    }),
    [gatedOffHrefs],
  )

  const filteredMainNavigation = useMemo(() => {
    const items = spacesMainNavigation.filter((i) => !gatedOffHrefs.has(i.href))
    if (!defiV1) return items
    const after = items.findIndex((i) => i.href === AppRoutes.spaces.index) + 1
    return [...items.slice(0, after), TREASURY, ...items.slice(after)]
  }, [gatedOffHrefs, defiV1])

  const { mainNavItems, setupGroup } = useResolvedSidebarNav(
    filteredMainNavigation,
    filteredSetupGroup,
    prototype
      ? {
          getLink: prototype.getLink,
          isItemDisabled: () => false,
          isItemActive: prototype.isItemActive ?? isItemActive,
        }
      : { getLink, isItemDisabled, isItemActive },
  )

  return (
    <SpacesSidebarVariant
      mainNavItems={mainNavItems}
      setupGroup={setupGroup}
      selectedSpace={selectedSpace}
      spaces={spaces}
      spaceInitial={spaceInitial}
      isLoading={isLoading}
      header={prototype?.header}
    />
  )
}
