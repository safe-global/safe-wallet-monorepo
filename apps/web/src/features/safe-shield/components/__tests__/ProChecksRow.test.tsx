import { act, fireEvent, render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { ProChecksRow } from '../ProChecksRow'

jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))

const mockTrackPlanSelectionStarted = jest.fn()
jest.mock('@/features/spaces/public/services/planSelection', () => ({
  ...jest.requireActual('@/features/spaces/public/services/planSelection'),
  trackPlanSelectionStarted: (props: unknown) => mockTrackPlanSelectionStarted(props),
}))

const openTryForFree = async () => {
  fireEvent.focus(screen.getByTestId('pro-tag'))
  await act(() => jest.advanceTimersByTimeAsync(500))
  return screen.findByRole('link', { name: 'Try for free' })
}

describe('ProChecksRow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('tracks the upgrade prompt and its click only without Pro', async () => {
    render(<ProChecksRow hasProFeatures />)
    expect(trackEvent).not.toHaveBeenCalled()

    render(<ProChecksRow hasProFeatures={false} />)
    fireEvent.click(await openTryForFree())
    const prompt = { Feature: 'safe_shield_checks', Location: 'tx_flow_safe_shield' }
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)
    expect(mockTrackPlanSelectionStarted).toHaveBeenCalledWith({ 'Entry Point': 'upgrade_prompt', ...prompt })
  })

  it('offers the free trial from the PRO tag, opening the Workspaces sign-in in a new tab', async () => {
    render(<ProChecksRow hasProFeatures={false} />)

    const tryForFree = await openTryForFree()

    expect(tryForFree).toHaveAttribute('href', '/welcome/spaces')
    expect(tryForFree).toHaveAttribute('target', '_blank')
  })

  it('only shows the chip with Pro', () => {
    render(<ProChecksRow hasProFeatures />)

    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(screen.queryByTestId('pro-tag')).not.toBeInTheDocument()
  })
})
