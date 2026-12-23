import { useRouter } from 'next/router'
import Head from 'next/head'
import { BRAND_NAME } from '@/config/constants'
import { useRedirectWhenOff } from '@/features/spaces/public/hooks/useFeatureRedirect'
import { AppRoutes } from '@/config/routes'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import WorkspaceReportsPage from '@/features/spaces/public/components/WorkspaceReportsPage'

export default function SpaceReportsPage() {
  const router = useRouter()
  const { spaceId } = router.query
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_REPORTS)
  useRedirectWhenOff(isEnabled, AppRoutes.spaces.index)

  if (!router.isReady || !spaceId || isEnabled !== true) {
    return null
  }

  return (
    <>
      <Head>
        <title>{`${BRAND_NAME} – Reports`}</title>
      </Head>

      <main>
        {/* Keyed, so nothing of one Workspace's reports carries over to the next */}
        <WorkspaceReportsPage key={spaceId as string} spaceId={spaceId as string} />
      </main>
    </>
  )
}
