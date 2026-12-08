import { FEATURES } from '@safe-global/utils/utils/chains'
import { AddressBookSourceProvider } from '@/components/common/AddressBookSourceProvider'
import { useHasFeature } from '@/hooks/useChains'
import AuthState from '../AuthState'
import SpaceAddressBookV2 from '../SpaceAddressBookV2'

export default function SpaceAddressBookPage({ spaceId }: { spaceId: string }) {
  const isV2Enabled = useHasFeature(FEATURES.WORKSPACES_ADDRESS_BOOK_V2)

  if (!isV2Enabled) return null

  return (
    <AuthState spaceId={spaceId}>
      <AddressBookSourceProvider source="spaceOnly">
        <SpaceAddressBookV2 />
      </AddressBookSourceProvider>
    </AuthState>
  )
}
