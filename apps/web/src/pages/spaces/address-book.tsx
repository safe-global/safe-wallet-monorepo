import { useRouter } from 'next/router'
import Head from 'next/head'
import { BRAND_NAME } from '@/config/constants'
import useFeatureRedirect from '@/features/spaces/public/hooks/useFeatureRedirect'
import { AppRoutes } from '@/config/routes'
import { FEATURES } from '@safe-global/utils/utils/chains'
import SpaceAddressBookContent from '@/features/spaces/public/components/SpaceAddressBookPage'

export default function SpaceAddressBookPage() {
  const router = useRouter()
  const { spaceId } = router.query
  useFeatureRedirect(FEATURES.WORKSPACES_ADDRESS_BOOK_V2, AppRoutes.spaces.index)

  if (!router.isReady || !spaceId) {
    return null
  }

  return (
    <>
      <Head>
        <title>{`${BRAND_NAME} – Workspace address book`}</title>
      </Head>

      <main>
        <SpaceAddressBookContent spaceId={spaceId as string} />
      </main>
    </>
  )
}
