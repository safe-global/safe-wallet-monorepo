import { AddressBookSourceProvider } from '@/components/common/AddressBookSourceProvider'
import AuthState from '../AuthState'
import SpaceAddressBookV2 from '../SpaceAddressBookV2'

export default function SpaceAddressBookPage({ spaceId }: { spaceId: string }) {
  return (
    <AuthState spaceId={spaceId}>
      <AddressBookSourceProvider source="spaceOnly">
        <SpaceAddressBookV2 />
      </AddressBookSourceProvider>
    </AuthState>
  )
}
