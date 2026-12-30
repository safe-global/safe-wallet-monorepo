import type { MockedFunction } from 'vitest'
import { render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import DrawerSimulation from '../components/DrawerSimulation'

vi.mock('@/services/analytics', async () =>
  (
    (await vi.importActual('@safe-global/test/mocks/analytics')) as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
)
const mockTrackEvent = trackEvent as MockedFunction<typeof trackEvent>

describe('DrawerSimulation', () => {
  beforeEach(() => {
    mockTrackEvent.mockClear()
  })

  it('runs the simulation and tracks that it started', () => {
    const onSimulate = vi.fn()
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
