import { Typography } from '@safe-global/views/components/ui/typography'
import { useDarkMode } from '@/hooks/useDarkMode'
import { cn } from '@safe-global/views/utils/cn'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { useIsActiveMember } from '../../public/hooks/useSpaceMembers'
import AuthState from '../AuthState'
import SpaceAssets from './SpaceAssets'

// AuthState shows the page before the membership is known, so the view waits for it
const TrackPageView = ({ spaceId }: { spaceId: string }) => {
  const isActiveMember = useIsActiveMember(spaceId)
  useTrackOnce(SPACE_EVENTS.ASSETS_PAGE_VIEWED, { workspace_id: spaceId }, isActiveMember)
  return null
}

export default function SpaceAssetsPage({ spaceId }: { spaceId: string }) {
  const isDarkMode = useDarkMode()

  return (
    <AuthState spaceId={spaceId}>
      <TrackPageView key={spaceId} spaceId={spaceId} />
      <div className={cn('shadcn-scope', isDarkMode && 'dark')}>
        <Typography variant="h2" className="mb-6 font-bold leading-[1] tracking-tight">
          Assets
        </Typography>

        <SpaceAssets key={spaceId} />
      </div>
    </AuthState>
  )
}
