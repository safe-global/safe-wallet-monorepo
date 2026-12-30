import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import SpaceAddressBookPage from '../../pages/spaces/address-book'
import { AppRoutes } from '@/config/routes'
import * as router from 'next/router'
import * as spacesFeatureUseFeatureRedirect from '@/features/spaces/public/hooks/useFeatureRedirect'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { faker } from '@faker-js/faker'

vi.mock('next/router', () => ({
  useRouter: vi.fn(),
}))

vi.mock('@/features/spaces/public/components/SpaceAddressBookPage', () => ({
  default: ({ spaceId }: { spaceId: string }) => <div data-testid="space-address-book">address book {spaceId}</div>,
}))
vi.mock('@/features/spaces/public/hooks/useFeatureRedirect', async () => ({
  ...(await vi.importActual('@/features/spaces/public/hooks/useFeatureRedirect')),
  default: vi.fn(),
}))

const SPACE_ID = faker.string.uuid()

const setup = ({ isReady = true, spaceId = SPACE_ID }: { isReady?: boolean; spaceId?: string } = {}) => {
  ;(router.useRouter as Mock).mockReturnValue({ isReady, query: spaceId ? { spaceId } : {} })
}

describe('SpaceAddressBookPage (/spaces/address-book)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
