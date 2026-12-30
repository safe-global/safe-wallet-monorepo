import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import SpacePlansPage from '../../pages/spaces/plans'
import { AppRoutes } from '@/config/routes'
import * as router from 'next/router'
import * as spacesFeature from '@/features/spaces/public/hooks/useFeatureRedirect'
import { chainBuilder } from '@/tests/builders/chains'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'

const mockUseIsSafeProAnnouncementEnabled = vi.fn<(...args: []) => boolean>()
const mockUseIsSafeProEnabled = vi.fn<(...args: []) => boolean>()
const mockUseCurrentChain = vi.fn<(...args: []) => Chain | undefined>()

vi.mock('next/router', () => ({
  useRouter: vi.fn(),
}))

vi.mock('@/features/spaces/public/components/SpacePlansPage', () => ({
  default: ({ spaceId }: { spaceId: string }) => <div data-testid="plans">plans {spaceId}</div>,
}))
vi.mock('@/features/spaces/public/hooks/useFeatureRedirect', async () => ({
  ...(await vi.importActual('@/features/spaces/public/hooks/useFeatureRedirect')),
  useRedirectWhenOff: vi.fn(),
}))

vi.mock('@/features/safe-pro-announcement/public/hooks/useIsSafeProAnnouncementEnabled', () => ({
  useIsSafeProAnnouncementEnabled: () => mockUseIsSafeProAnnouncementEnabled(),
}))

vi.mock('@/hooks/useIsSafeProEnabled', () => ({
  useIsSafeProEnabled: () => mockUseIsSafeProEnabled(),
}))

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: () => mockUseCurrentChain(),
}))

const SPACE_ID = 'space-uuid-1'

const setup = ({
  isAnnounced,
  isSafePro,
  isChainLoaded = true,
}: {
  isAnnounced: boolean
  isSafePro: boolean
  isChainLoaded?: boolean
}) => {
  ;(router.useRouter as Mock).mockReturnValue({ isReady: true, query: { spaceId: SPACE_ID } })
  mockUseIsSafeProAnnouncementEnabled.mockReturnValue(isAnnounced)
  mockUseIsSafeProEnabled.mockReturnValue(isSafePro)
  mockUseCurrentChain.mockReturnValue(isChainLoaded ? chainBuilder().build() : undefined)
}

describe('SpacePlansPage (/spaces/plans)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    { name: 'both Safe Pro flags are off', isAnnounced: false, isSafePro: false, isOn: false },
    { name: 'Safe Pro is only announced', isAnnounced: true, isSafePro: false, isOn: true },
    { name: 'Safe Pro is only live', isAnnounced: false, isSafePro: true, isOn: true },
    {
      name: 'the chain config is still loading',
      isAnnounced: false,
      isSafePro: false,
      isChainLoaded: false,
      isOn: undefined,
    },
  ])('hands $isOn to the spaces-index redirect when $name', ({ isAnnounced, isSafePro, isChainLoaded, isOn }) => {
    setup({ isAnnounced, isSafePro, isChainLoaded })

    render(<SpacePlansPage />)

    expect(spacesFeature.useRedirectWhenOff).toHaveBeenCalledWith(isOn, AppRoutes.spaces.index)
  })

  it('renders the plans page for the spaceId in the query', () => {
    setup({ isAnnounced: true, isSafePro: false })

    render(<SpacePlansPage />)

    expect(screen.getByTestId('plans')).toHaveTextContent(`plans ${SPACE_ID}`)
  })
})
