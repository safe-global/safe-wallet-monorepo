import type * as UseSpaceMembersModule from '../../../public/hooks/useSpaceMembers'
import { render, screen } from '@testing-library/react'
import SpaceListInvite from '../index'
import { spaceBuilder } from '@/tests/builders/space'
import { faker } from '@faker-js/faker'

const EMAIL = faker.internet.email()

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/hooks/useDarkMode', () => ({
  useDarkMode: vi.fn(() => false),
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    VIEW_INVITING_SPACE: { action: 'view inviting space', category: 'spaces' },
    ACCEPT_INVITE: { action: 'accept invite', category: 'spaces' },
    DECLINE_INVITE: { action: 'decline invite', category: 'spaces' },
  },
  SPACE_LABELS: { space_list_page: 'space_list_page' },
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

vi.mock('../../../public/hooks/useSpaceMembers', async () => {
  const actualUseSpaceMembers = await vi.importActual<typeof UseSpaceMembersModule>(
    '../../../public/hooks/useSpaceMembers',
  )
  return {
    ...actualUseSpaceMembers,
    MemberStatus: { INVITED: 'INVITED', ACTIVE: 'ACTIVE', DECLINED: 'DECLINED' },
  }
})

vi.mock('@safe-global/views/features/spaces/components/SpaceCard', () => ({
  SpaceSummary: () => <div data-testid="space-summary" />,
}))

describe('SpaceListInvite', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the space name as the invitation target', () => {
    const space = spaceBuilder().with({ name: 'Test Space' }).build()
    render(<SpaceListInvite space={space} invitedByName={undefined} />)
    expect(screen.getByText('Test Space')).toBeInTheDocument()
  })

  it('passes the inviter name through to the Inviter component', () => {
    render(<SpaceListInvite space={spaceBuilder().build()} invitedByName={EMAIL} />)
    expect(screen.getByTestId('inviter')).toHaveTextContent(EMAIL)
  })

  it('renders no inviter element when invitedByName is undefined', () => {
    render(<SpaceListInvite space={spaceBuilder().build()} invitedByName={undefined} />)
    expect(screen.queryByTestId('inviter')).not.toBeInTheDocument()
  })

  it('does not link into the space — pending members have no access until they accept', () => {
    render(<SpaceListInvite space={spaceBuilder().build()} invitedByName={undefined} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
