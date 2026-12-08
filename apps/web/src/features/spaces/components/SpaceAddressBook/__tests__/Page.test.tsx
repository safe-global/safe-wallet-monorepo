import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import SpaceAddressBookPage from '../Page'

jest.mock('@/hooks/useChains', () => ({ useHasFeature: jest.fn() }))
jest.mock('../../AuthState', () => {
  const AuthState = ({ children }: { children: ReactNode }) => <>{children}</>
  return AuthState
})
jest.mock('@/components/common/AddressBookSourceProvider', () => ({
  AddressBookSourceProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
jest.mock('../../SpaceAddressBookV2', () => {
  const SpaceAddressBookV2 = () => <div>Address book v2</div>
  return SpaceAddressBookV2
})

const mockV2Flag = (enabled: boolean | undefined) =>
  (useHasFeature as jest.Mock).mockImplementation((feature: FEATURES) =>
    feature === FEATURES.WORKSPACES_ADDRESS_BOOK_V2 ? enabled : false,
  )

describe('SpaceAddressBookPage', () => {
  it('renders the v2 address book when the flag is on', () => {
    mockV2Flag(true)

    render(<SpaceAddressBookPage spaceId="1" />)

    expect(screen.getByText('Address book v2')).toBeInTheDocument()
  })

  it.each([
    ['off', false],
    ['unknown', undefined],
  ])('renders nothing while the v2 flag is %s', (_, enabled) => {
    mockV2Flag(enabled)

    const { container } = render(<SpaceAddressBookPage spaceId="1" />)

    expect(container).toBeEmptyDOMElement()
  })
})
