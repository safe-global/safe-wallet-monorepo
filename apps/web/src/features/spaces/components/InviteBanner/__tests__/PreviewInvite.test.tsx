import { render, screen } from '@testing-library/react'
import PreviewInvite from '../PreviewInvite'
import { spaceBuilder, spaceMemberBuilder } from '@/tests/builders/space'
import { faker } from '@faker-js/faker'

const EMAIL = faker.internet.email()
const CURRENT_USER_ID = 1

const buildSpaceWithInviter = (invitedByName?: string) =>
  spaceBuilder()
    .with({
      members: [
        spaceMemberBuilder()
          .with({ user: { id: CURRENT_USER_ID }, invitedByName })
          .build(),
      ],
    })
    .build()

const mockUseUsersGetWithWalletsV1Query = vi.fn()
const mockUseSpacesGetOneV1Query = vi.fn()
const mockUseCurrentSpaceId = vi.fn()

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    ACCEPT_INVITE: { action: 'accept invite', category: 'spaces' },
    DECLINE_INVITE: { action: 'decline invite', category: 'spaces' },
  },
  SPACE_LABELS: { preview_banner: 'preview_banner' },
}))

vi.mock('@/store', () => ({
  useAppSelector: vi.fn(() => true),
  useAppDispatch: () => vi.fn(),
}))

vi.mock('@/store/authSlice', () => ({
  isAuthenticated: vi.fn(),
}))

vi.mock('@/hooks/useDarkMode', () => ({
  useDarkMode: () => false,
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpacesGetOneV1Query: (...args: unknown[]) => mockUseSpacesGetOneV1Query(...args),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/users', () => ({
  useUsersGetWithWalletsV1Query: (...args: unknown[]) => mockUseUsersGetWithWalletsV1Query(...args),
}))

vi.mock('../../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockUseCurrentSpaceId(),
}))

vi.mock('../Inviter', () => ({
  default: ({ invitedByName }: { invitedByName: string | undefined }) =>
    invitedByName ? <div data-testid="inviter">{invitedByName}</div> : null,
}))

vi.mock('../AcceptButton', () => ({
  default: () => <button data-testid="accept-button">Accept</button>,
}))

vi.mock('../DeclineButton', () => ({
  default: () => <button data-testid="decline-button">Decline</button>,
}))

vi.mock('@/components/common/InitialsAvatar', () => ({
  default: ({ name }: { name: string }) => <div data-testid="initials-avatar" data-name={name} />,
}))

vi.mock('@/components/common/Track', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

describe('PreviewInvite', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseCurrentSpaceId.mockReturnValue('42')
    mockUseSpacesGetOneV1Query.mockReturnValue({ currentData: spaceBuilder().build() })
    mockUseUsersGetWithWalletsV1Query.mockReturnValue({ currentData: { id: CURRENT_USER_ID } })
  })

  it('renders nothing when there is no space loaded', () => {
    mockUseSpacesGetOneV1Query.mockReturnValue({ currentData: undefined })
    const { container } = render(<PreviewInvite />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders the space name as the invitation target', () => {
    const space = spaceBuilder().with({ name: 'Test Space' }).build()
    mockUseSpacesGetOneV1Query.mockReturnValue({ currentData: space })
    render(<PreviewInvite />)
    expect(screen.getByText('Test Space')).toBeInTheDocument()
  })

  it('passes the resolved inviter name through to the Inviter component', () => {
    mockUseSpacesGetOneV1Query.mockReturnValue({ currentData: buildSpaceWithInviter(EMAIL) })
    render(<PreviewInvite />)
    expect(screen.getByTestId('inviter')).toHaveTextContent(EMAIL)
  })

  it('renders no inviter element when the member has no inviter name', () => {
    mockUseSpacesGetOneV1Query.mockReturnValue({ currentData: buildSpaceWithInviter(undefined) })
    render(<PreviewInvite />)
    expect(screen.queryByTestId('inviter')).not.toBeInTheDocument()
  })
})
