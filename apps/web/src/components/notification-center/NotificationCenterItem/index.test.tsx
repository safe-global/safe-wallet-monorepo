import { faker } from '@faker-js/faker'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import NotificationCenterItem from './index'

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as jest.MockedFunction<typeof trackEvent>

describe('NotificationCenterItem', () => {
  it('tracks the event of a link with the notification center source', () => {
    mockTrackEvent.mockClear()
    const params = { workspace_id: faker.string.uuid(), transactions: 1 }
    render(
      <NotificationCenterItem
        id={faker.string.uuid()}
        groupKey={faker.string.alpha(8)}
        message={faker.lorem.sentence()}
        variant="info"
        timestamp={Date.now()}
        link={{
          href: '/spaces/transactions',
          title: 'View transactions',
          track: { event: SPACE_EVENTS.QUEUE_NOTIFICATION_CLICKED, params },
        }}
        handleClose={jest.fn()}
      />,
    )

    fireEvent.click(screen.getByText('View transactions'))

    expect(mockTrackEvent).toHaveBeenCalledWith(SPACE_EVENTS.QUEUE_NOTIFICATION_CLICKED, {
      ...params,
      source: 'notification_center',
    })
  })
})
