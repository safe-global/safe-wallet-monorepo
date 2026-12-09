import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import SpaceAddressBookPage from '../Page'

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

describe('SpaceAddressBookPage', () => {
  it('renders the v2 address book', () => {
    render(<SpaceAddressBookPage spaceId="1" />)

    expect(screen.getByText('Address book v2')).toBeInTheDocument()
  })
})
