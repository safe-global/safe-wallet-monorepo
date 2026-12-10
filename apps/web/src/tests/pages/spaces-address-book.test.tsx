import { render, screen } from '@testing-library/react'
import SpaceAddressBookPage from '../../pages/spaces/address-book'
import { AppRoutes } from '@/config/routes'
import * as router from 'next/router'
import * as spacesFeatureUseFeatureRedirect from '@/features/spaces/public/hooks/useFeatureRedirect'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { faker } from '@faker-js/faker'

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}))

jest.mock('@/features/spaces/public/components/SpaceAddressBookPage', () => ({
  __esModule: true,
  default: ({ spaceId }: { spaceId: string }) => <div data-testid="space-address-book">address book {spaceId}</div>,
}))
jest.mock('@/features/spaces/public/hooks/useFeatureRedirect', () => ({
  ...jest.requireActual('@/features/spaces/public/hooks/useFeatureRedirect'),
  __esModule: true,
  default: jest.fn(),
}))

const SPACE_ID = faker.string.uuid()

const setup = ({ isReady = true, spaceId = SPACE_ID }: { isReady?: boolean; spaceId?: string } = {}) => {
  ;(router.useRouter as jest.Mock).mockReturnValue({ isReady, query: spaceId ? { spaceId } : {} })
}

describe('SpaceAddressBookPage (/spaces/address-book)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('redirects to the spaces index when the WORKSPACES_ADDRESS_BOOK_V2 flag is off', () => {
    setup()

    render(<SpaceAddressBookPage />)

    expect(spacesFeatureUseFeatureRedirect.default).toHaveBeenCalledWith(
      FEATURES.WORKSPACES_ADDRESS_BOOK_V2,
      AppRoutes.spaces.index,
    )
  })

  it('renders the address book for the spaceId in the URL', () => {
    setup()

    render(<SpaceAddressBookPage />)

    expect(screen.getByTestId('space-address-book')).toHaveTextContent(`address book ${SPACE_ID}`)
  })

  it('renders nothing until the router has the spaceId', () => {
    setup({ spaceId: '' })

    const { container } = render(<SpaceAddressBookPage />)

    expect(container).toBeEmptyDOMElement()
  })
})
