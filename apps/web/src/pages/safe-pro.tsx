import Head from 'next/head'
import { BRAND_NAME } from '@/config/constants'
import SafeProPlansPage from '@/features/spaces/public/components/SafeProPlansPage'

export default function SafeProPage() {
  return (
    <>
      <Head>
        <title>{`${BRAND_NAME} – Plans`}</title>
      </Head>

      <main>
        <SafeProPlansPage />
      </main>
    </>
  )
}
