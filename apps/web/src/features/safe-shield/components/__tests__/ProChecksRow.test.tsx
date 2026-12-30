import { fireEvent, render, screen } from '@/tests/test-utils'
import { openProTag } from '@/tests/proTag'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { ProChecksRow } from '../ProChecksRow'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockTrackPlanSelectionStarted = vi.fn()
vi.mock('@/features/spaces/public/services/planSelection', async () => ({
  ...(await vi.importActual('@/features/spaces/public/services/planSelection')),
  trackPlanSelectionStarted: (props: unknown) => mockTrackPlanSelectionStarted(props),
}))

describe('ProChecksRow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('tracks the upgrade prompt and its click only without Pro', async () => {
    render(<ProChecksRow hasProFeatures />)
    expect(trackEvent).not.toHaveBeenCalled()

    render(<ProChecksRow hasProFeatures={false} />)
    fireEvent.click(await openProTag())
    const prompt = { Feature: 'safe_shield_checks', Location: 'tx_flow_safe_shield' }
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)
    expect(mockTrackPlanSelectionStarted).toHaveBeenCalledWith({ 'Entry Point': 'upgrade_prompt', ...prompt })
  })

  it('titles the PRO tag card with the extra checks and opens the Workspaces sign-in in a new tab', async () => {
    render(<ProChecksRow hasProFeatures={false} />)

    const tryForFree = await openProTag()

    expect(screen.getByText('Catch risky transactions with extra checks')).toBeInTheDocument()
    expect(tryForFree).toHaveAttribute('href', '/welcome/spaces')
    expect(tryForFree).toHaveAttribute('target', '_blank')
  })

  it('only shows the chip with Pro', () => {
    render(<ProChecksRow hasProFeatures />)

    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(screen.queryByTestId('pro-tag')).not.toBeInTheDocument()
  })
})
