import { faker } from '@faker-js/faker'
import { AppRoutes } from '@/config/routes'
import { render, screen } from '@/tests/test-utils'
import SpaceAssetsPage from '../../pages/spaces/assets'

jest.mock('@/hooks/useChains', () => ({ useHasFeature: jest.fn() }))
jest.mock('@/features/spaces/public/components/SpaceAssetsPage', () => ({
  __esModule: true,
  default: ({ spaceId }: { spaceId: string }) => <div data-testid="space-assets">assets {spaceId}</div>,
}))

const mockUseHasFeature = jest.requireMock('@/hooks/useChains').useHasFeature as jest.Mock

const renderPage = (spaceId: string) => {
  const push = jest.fn(() => Promise.resolve(true))
  render(<SpaceAssetsPage />, { routerProps: { isReady: true, query: { spaceId }, push } })
  return push
}

describe('SpaceAssetsPage (/spaces/assets)', () => {
  const spaceId = faker.string.uuid()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('redirects to the Workspace home when the SPACE_ASSETS flag is off', () => {
    mockUseHasFeature.mockReturnValue(false)

    const push = renderPage(spaceId)

    expect(push).toHaveBeenCalledWith({ pathname: AppRoutes.spaces.index, query: { spaceId } })
  })

  it('shows the Workspace assets and stays when the SPACE_ASSETS flag is on', () => {
    mockUseHasFeature.mockReturnValue(true)

    const push = renderPage(spaceId)

    expect(screen.getByTestId('space-assets')).toHaveTextContent(`assets ${spaceId}`)
    expect(push).not.toHaveBeenCalled()
  })
})
