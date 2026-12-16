import { render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import DrawerSimulation from '../components/DrawerSimulation'

jest.mock('@/services/analytics', () =>
  (
    jest.requireActual('@safe-global/test/mocks/analytics') as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as jest.MockedFunction<typeof trackEvent>

describe('DrawerSimulation', () => {
  beforeEach(() => mockTrackEvent.mockClear())

  it('runs the simulation and tracks that it started', () => {
    const onSimulate = jest.fn()
    render(<DrawerSimulation state={{ kind: 'ready', onSimulate }} />, { routerProps: { query: { spaceId: '7' } } })

    screen.getByRole('button', { name: 'Simulate' }).click()

    expect(onSimulate).toHaveBeenCalled()
    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: SPACE_EVENTS.QUEUE_DRAWER_SIMULATION_STARTED.action }),
      { workspace_id: '7' },
    )
  })

  it('tracks nothing while the simulation cannot run', () => {
    render(<DrawerSimulation state={{ kind: 'ready' }} />)

    screen.getByRole('button', { name: 'Simulate' }).click()

    expect(mockTrackEvent).not.toHaveBeenCalled()
  })
})
