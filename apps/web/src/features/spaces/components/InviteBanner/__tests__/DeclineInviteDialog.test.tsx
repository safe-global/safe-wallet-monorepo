import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import DeclineInviteDialog from '../DeclineInviteDialog'
import { spaceBuilder } from '@/tests/builders/space'

const mockDispatch = vi.fn()
const mockDeclineInvite = vi.fn()

const mockSpace = spaceBuilder().build()

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    DECLINE_INVITE_SUBMIT: { action: 'Submit decline invitation', category: 'spaces' },
  },
  SPACE_LABELS: {},
}))

vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
}))

vi.mock('@/hooks/useDarkMode', () => ({ useDarkMode: () => false }))

vi.mock('@/store/notificationsSlice', () => ({
  showNotification: (payload: unknown) => ({ type: 'notifications/show', payload }),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useMembersDeclineInviteV1Mutation: () => [mockDeclineInvite],
}))

vi.mock('@/components/common/ModalDialog', () => ({
  default: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div>{children}</div> : null),
}))

vi.mock('@/components/tx/ErrorMessage', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

describe('DeclineInviteDialog tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('tracks DECLINE_INVITE_SUBMIT with workspace_id for both GA and Mixpanel exactly once on confirm', async () => {
    mockDeclineInvite.mockResolvedValue({})

    render(<DeclineInviteDialog space={mockSpace} onClose={vi.fn()} />)

    fireEvent.click(screen.getByTestId('decline-btn'))

    await waitFor(() => {
      expect(trackEvent).toHaveBeenCalledTimes(1)
      expect(trackEvent).toHaveBeenCalledWith(
        { ...SPACE_EVENTS.DECLINE_INVITE_SUBMIT, label: mockSpace.uuid },
        { workspace_id: mockSpace.uuid },
      )
    })
  })
})
