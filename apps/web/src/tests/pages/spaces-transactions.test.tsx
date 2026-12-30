import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import SpaceTransactionsPage from '../../pages/spaces/transactions'
import { AppRoutes } from '@/config/routes'
import * as router from 'next/router'
import * as spacesFeatureUseCurrentSpaceId from '@/features/spaces/public/hooks/useCurrentSpaceId'
import * as spacesFeatureUseFeatureRedirect from '@/features/spaces/public/hooks/useFeatureRedirect'
import { FEATURES } from '@safe-global/utils/utils/chains'

vi.mock('next/router', () => ({
  useRouter: vi.fn(),
}))

vi.mock('@/features/spaces/public/components/SpaceTransactionsPage', () => ({
  default: ({ spaceId }: { spaceId: string }) => <div data-testid="space-transactions">transactions {spaceId}</div>,
}))
vi.mock('@/features/spaces/public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: vi.fn(),
}))
vi.mock('@/features/spaces/public/hooks/useFeatureRedirect', async () => ({
  ...(await vi.importActual('@/features/spaces/public/hooks/useFeatureRedirect')),
  default: vi.fn(),
}))

const SPACE_ID = 'space-uuid-1'

const setup = ({ isReady = true, spaceId = SPACE_ID }: { isReady?: boolean; spaceId?: string } = {}) => {
  ;(router.useRouter as Mock).mockReturnValue({ isReady, query: spaceId ? { spaceId } : {} })
  ;(spacesFeatureUseCurrentSpaceId.useCurrentSpaceId as Mock).mockReturnValue(spaceId || null)
}

describe('SpaceTransactionsPage (/spaces/transactions)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects to the spaces index when the SPACE_TRANSACTIONS flag is off', () => {
    setup()

    render(<SpaceTransactionsPage />)

    expect(spacesFeatureUseFeatureRedirect.default).toHaveBeenCalledWith(
      FEATURES.SPACE_TRANSACTIONS,
      AppRoutes.spaces.index,
    )
  })

  it('renders the space transactions page for the spaceId in the URL', () => {
    setup()

    render(<SpaceTransactionsPage />)

    expect(screen.getByTestId('space-transactions')).toHaveTextContent(`transactions ${SPACE_ID}`)
  })

  it('renders nothing until the router has the spaceId', () => {
    setup({ spaceId: '' })

    const { container } = render(<SpaceTransactionsPage />)

    expect(container).toBeEmptyDOMElement()
  })
})
