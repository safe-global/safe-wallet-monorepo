import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useCurrentSpaceId } from '../../../public/hooks/useCurrentSpaceId'
import { useIsAdmin, useSpaceMembersByStatus } from '../../../public/hooks/useSpaceMembers'
import WorkspaceTwoFactorSection from '@/features/oidc-auth/public/components/WorkspaceTwoFactorSection'
import { useSpacesGetOneV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import IdentitySection from '../sections/IdentitySection'
import AppearanceSection from '../sections/AppearanceSection'
import DangerZoneSection from '../sections/DangerZoneSection'
import WorkspaceTourSection from '../../WorkspaceTour/WorkspaceTourSection'
import CurrencySection from '../sections/CurrencySection/CurrencySection'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'

const GeneralPage = () => {
  const spaceId = useCurrentSpaceId()
  const isSignedIn = useAppSelector(isAuthenticated)
  const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId ?? '' }, { skip: !isSignedIn || !spaceId })
  const { activeMembers } = useSpaceMembersByStatus()
  const isAdmin = useIsAdmin()
  const isReportsEnabled = useHasFeature(FEATURES.WORKSPACE_REPORTS) === true

  return (
    <div data-testid="settings-general-page">
      <IdentitySection space={space} />
      {isReportsEnabled && <CurrencySection />}
      <WorkspaceTwoFactorSection members={activeMembers} spaceId={spaceId ?? undefined} isAdmin={isAdmin} />
      <AppearanceSection />
      <WorkspaceTourSection />
      <DangerZoneSection space={space} />
    </div>
  )
}

export default GeneralPage
